import AsyncStorage from '@react-native-async-storage/async-storage';
import { OutboxItem } from './types';
import { supabase, isBackendConfigured, TABLES } from './supabase';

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

export type FlushResult = { sent: number; failed: number; skipped: boolean };

export async function flush(): Promise<FlushResult> {
  const items = await load();
  if (!items.length) return { sent: 0, failed: 0, skipped: false };
  if (!isBackendConfigured) return { sent: 0, failed: 0, skipped: true };

  const sb = supabase();
  if (!sb) return { sent: 0, failed: 0, skipped: true };

  const remaining: OutboxItem[] = [];
  let sent = 0;

  for (const item of items) {
    try {
      const { error } = await sb.from(tableFor(item.kind)).insert(item.payload as never);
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
