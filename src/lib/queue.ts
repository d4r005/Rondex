import AsyncStorage from '@react-native-async-storage/async-storage';
import { OutboxItem } from './types';
import { supabase, isBackendConfigured, hasServerSession, TABLES } from './supabase';
import { guardId, roundId, siteId } from './ids';

const KEY = 'rondex.outbox.v1';
const listeners = new Set<(n: number) => void>();

let cache: OutboxItem[] | null = null;

async function load(): Promise<OutboxItem[]> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as OutboxItem[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

async function persist(items: OutboxItem[]) {
  cache = items;
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((fn) => fn(items.length));
}

export function subscribeOutbox(fn: (n: number) => void) {
  listeners.add(fn);
  load().then((items) => fn(items.length));
  return () => listeners.delete(fn);
}

export async function pendingCount(): Promise<number> {
  return (await load()).length;
}

/** Guarda el registro localmente y lo encola para enviarlo cuando haya red. */
export async function enqueue(kind: OutboxItem['kind'], payload: unknown): Promise<OutboxItem> {
  const items = await load();
  const item: OutboxItem = {
    id: `ob-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  await persist([...items, item]);
  // Intento inmediato: si falla, queda en la cola y se reintenta después.
  flush().catch(() => undefined);
  return item;
}

const tableFor = (kind: OutboxItem['kind']) =>
  kind === 'scan'
    ? TABLES.scans
    : kind === 'incident'
      ? TABLES.incidents
      : kind === 'log'
        ? TABLES.logEntries
        : kind === 'visit'
          ? TABLES.visits
          : TABLES.sos;

type Row = Record<string, unknown>;

type Payload = {
  round?: { localId: string; index: number; windowStart: string; windowEnd: string };
  guard?: { localId: string; employeeNo?: string };
  [key: string]: unknown;
};

const str = (value: unknown) => (typeof value === 'string' && value.length ? value : null);

/**
 * Convierte un elemento de la cola en la fila que espera Postgres.
 *
 * Aquí es donde los ids locales se cambian por uuid: `round_id` y `guard_id`
 * son uuid en la base, y `client_id` viaja siempre para que un reintento no
 * duplique el registro.
 */
async function buildRow(item: OutboxItem): Promise<Row | null> {
  const p = (item.payload ?? {}) as Payload;

  if (item.kind === 'scan') {
    if (!p.round) return null;
    const round = await roundId(p.round, p.guard);
    // Sin ronda no hay escaneo válido: se queda en la cola para el siguiente intento.
    if (!round) return null;
    return {
      client_id: item.id,
      round_id: round,
      checkpoint_id: str(p.checkpoint_id),
      guard_id: await guardId(p.guard),
      scanned_at: str(p.scanned_at) ?? new Date().toISOString(),
      method: str(p.method) ?? 'qr',
      gps_ok: Boolean(p.gps_ok),
      distance_m: typeof p.distance_m === 'number' ? Math.round(p.distance_m) : null,
      photo_url: str(p.photo_url),
      note: str(p.note),
      checklist: (p.checklist as Row) ?? {},
    };
  }

  if (item.kind === 'incident') {
    return {
      client_id: item.id,
      site_id: await siteId(),
      guard_id: await guardId(p.guard),
      folio: str(p.folio),
      category: str(p.category) ?? 'Incidente',
      severity: str(p.severity) ?? 'media',
      description: str(p.description) ?? '',
      checkpoint_id: str(p.checkpoint_id),
      photo_url: str(p.photo_url),
      status: str(p.status) ?? 'abierto',
      guard_name: str(p.guard_name),
      created_at: str(p.created_at) ?? new Date().toISOString(),
    };
  }

  if (item.kind === 'log') {
    return {
      client_id: item.id,
      site_id: await siteId(),
      guard_id: await guardId(p.guard),
      author: str(p.author),
      kind: str(p.kind) ?? 'novedad',
      shift: str(p.shift),
      text: str(p.text) ?? '',
      created_at: str(p.created_at) ?? new Date().toISOString(),
    };
  }

  if (item.kind === 'visit') {
    return {
      client_id: item.id,
      site_id: await siteId(),
      name: str(p.name) ?? '',
      company: str(p.company),
      plate: str(p.plate),
      badge: str(p.badge),
      host: str(p.host),
      purpose: str(p.purpose),
      photo_url: str(p.photo_url),
      in_at: str(p.in_at) ?? new Date().toISOString(),
    };
  }

  return {
    client_id: item.id,
    site_id: await siteId(),
    guard_id: await guardId(p.guard),
    guard_name: str(p.guard_name),
    lat: typeof p.lat === 'number' ? p.lat : null,
    lng: typeof p.lng === 'number' ? p.lng : null,
    location: str(p.location),
    created_at: str(p.created_at) ?? new Date().toISOString(),
  };
}

type DbError = { code?: string; message?: string } | null;

const isClientDuplicate = (error: DbError) =>
  error?.code === '23505' && String(error.message ?? '').includes('client_id');

/** Folio repetido: se corrige con otro número en lugar de perder el incidente. */
const newFolio = (folio: string | null) =>
  `INC-${new Date().getFullYear()}-${String(1000 + Math.floor(Math.random() * 8999))}`;

export type FlushResult = {
  sent: number;
  failed: number;
  skipped: boolean;
  reason?: 'offline' | 'no-session';
};

export async function flush(): Promise<FlushResult> {
  const items = await load();
  if (!items.length) return { sent: 0, failed: 0, skipped: false };
  if (!isBackendConfigured) return { sent: 0, failed: 0, skipped: true, reason: 'offline' };

  const sb = supabase();
  if (!sb) return { sent: 0, failed: 0, skipped: true, reason: 'offline' };

  // RLS exige usuario autenticado: sin sesión del servidor no se intenta nada.
  if (!(await hasServerSession())) {
    return { sent: 0, failed: items.length, skipped: true, reason: 'no-session' };
  }

  const remaining: OutboxItem[] = [];
  let sent = 0;

  for (const item of items) {
    try {
      const row = await buildRow(item);
      if (!row) throw new Error('sin referencias');

      let { error } = await sb.from(tableFor(item.kind)).insert(row as never);

      // 23505 = choque de único. Si chocó el client_id, el registro ya se había
      // enviado en un intento anterior: se descarta sin duplicar.
      if (isClientDuplicate(error)) {
        sent += 1;
        continue;
      }

      // El folio es aleatorio y único en la tabla; si choca se repite con otro.
      if (error?.code === '23505' && item.kind === 'incident') {
        const retry = await sb
          .from(tableFor(item.kind))
          .insert({ ...row, folio: newFolio(str(row.folio)) } as never);
        error = retry.error;
        if (!error || isClientDuplicate(error)) {
          sent += 1;
          continue;
        }
      }

      if (error) throw error;
      sent += 1;
    } catch {
      remaining.push({ ...item, attempts: item.attempts + 1 });
    }
  }

  await persist(remaining);
  return { sent, failed: remaining.length, skipped: false };
}

export async function clearOutbox() {
  await persist([]);
}
