import { Checkpoint, CheckMethod, Role, Site } from './types';
import { supabase, TABLES } from './supabase';

/**
 * Lecturas del catálogo contra Supabase.
 *
 * La app funciona sin red: estas funciones devuelven `null` (o arreglo vacío)
 * cuando no hay backend, no hay sesión o la consulta falla, y el llamador se
 * queda con el catálogo guardado en el dispositivo.
 */

export type RemoteProfile = {
  id: string;
  fullName: string;
  employeeNo: string;
  role: Role;
  siteId: string | null;
};

export type RemoteRoute = {
  id: string;
  name: string;
  /** 'HH:MM:SS' tal como lo devuelve Postgres */
  windowStart: string;
  windowEnd: string;
  frequencyMin: number;
  checkpointIds: string[];
};

type Row = Record<string, unknown>;

const num = (value: unknown, fallback: number) => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const asMethod = (value: unknown): CheckMethod =>
  value === 'nfc' || value === 'gps' ? value : 'qr';

const asRole = (value: unknown): Role =>
  value === 'admin' || value === 'supervisor' ? value : 'guardia';

const asChecklist = (value: unknown) => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Row => Boolean(item) && typeof item === 'object')
    .map((item, i) => ({
      id: String(item.id ?? `c${i + 1}`),
      label: String(item.label ?? ''),
      critical: Boolean(item.critical),
    }))
    .filter((item) => item.label.length > 0);
};

export const toCheckpoint = (row: Row): Checkpoint => ({
  id: String(row.id),
  code: String(row.code ?? row.id),
  name: String(row.name ?? 'Punto'),
  zone: String(row.zone ?? 'Planta'),
  method: asMethod(row.method),
  risk: (num(row.risk, 1) >= 3 ? 3 : num(row.risk, 1) === 2 ? 2 : 1) as 1 | 2 | 3,
  requiresPhoto: Boolean(row.requires_photo),
  checklist: asChecklist(row.checklist),
  x: num(row.map_x, 50),
  y: num(row.map_y, 50),
});

/** Sitio de la planta (por defecto PL-01). */
export async function fetchSite(code = 'PL-01'): Promise<Site | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from(TABLES.sites)
    .select('id,code,name,timezone')
    .eq('code', code)
    .limit(1);
  if (error || !data?.length) return null;
  const row = data[0] as Row;
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    timezone: String(row.timezone ?? 'America/Mexico_City'),
  };
}

/** Puntos activos del sitio, en el orden de la ruta. */
export async function fetchCheckpoints(siteId: string): Promise<Checkpoint[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.checkpoints)
    .select('id,code,name,zone,method,risk,requires_photo,checklist,map_x,map_y,order_index')
    .eq('site_id', siteId)
    .eq('active', true)
    .order('order_index', { ascending: true });
  if (error || !data?.length) return [];
  return (data as Row[]).map(toCheckpoint);
}

/** Ruta activa del sitio con sus puntos en orden. */
export async function fetchRoute(siteId: string): Promise<RemoteRoute | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from(TABLES.routes)
    .select('id,name,window_start,window_end,frequency_min,created_at')
    .eq('site_id', siteId)
    .eq('active', true)
    .order('created_at', { ascending: true })
    .limit(1);
  if (error || !data?.length) return null;
  const row = data[0] as Row;
  const routeId = String(row.id);

  const links = await sb
    .from(TABLES.routeCheckpoints)
    .select('checkpoint_id,order_index')
    .eq('route_id', routeId)
    .order('order_index', { ascending: true });

  const checkpointIds = (links.data ?? []).map((l) => String((l as Row).checkpoint_id));

  return {
    id: routeId,
    name: String(row.name ?? 'Ronda'),
    windowStart: String(row.window_start ?? '00:00:00'),
    windowEnd: String(row.window_end ?? '23:59:00'),
    frequencyMin: num(row.frequency_min, 120),
    checkpointIds,
  };
}

/** Perfil del usuario autenticado (nombre, empleado, rol y sitio). */
export async function fetchProfile(userId: string): Promise<RemoteProfile | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from(TABLES.profiles)
    .select('id,full_name,employee_no,role,site_id')
    .eq('id', userId)
    .limit(1);
  if (error || !data?.length) return null;
  const row = data[0] as Row;
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? 'Usuario'),
    employeeNo: String(row.employee_no ?? '—'),
    role: asRole(row.role),
    siteId: row.site_id ? String(row.site_id) : null,
  };
}

/** Perfil por número de empleado (para mapear los ids locales de la cola). */
export async function fetchProfileByEmployee(employeeNo: string): Promise<RemoteProfile | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from(TABLES.profiles)
    .select('id,full_name,employee_no,role,site_id')
    .eq('employee_no', employeeNo)
    .limit(1);
  if (error || !data?.length) return null;
  const row = data[0] as Row;
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? 'Usuario'),
    employeeNo: String(row.employee_no ?? employeeNo),
    role: asRole(row.role),
    siteId: row.site_id ? String(row.site_id) : null,
  };
}

const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map((part) => Number(part));
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
};

/**
 * Ventana de la ronda que toca ahora, calculada con la frecuencia de la ruta.
 * Con frecuencia de 120 min y ventana 00:00–23:59 salen 12 rondas de 2 h.
 */
export function roundWindow(
  route: Pick<RemoteRoute, 'windowStart' | 'windowEnd' | 'frequencyMin'>,
  now = new Date(),
) {
  const freq = Math.max(15, route.frequencyMin || 120);
  const from = minutesOf(route.windowStart);
  const to = minutesOf(route.windowEnd);
  const span = Math.max(freq, to - from + 1);
  const total = Math.max(1, Math.round(span / freq));

  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);

  const minsNow = now.getHours() * 60 + now.getMinutes();
  const raw = Math.floor((minsNow - from) / freq);
  const slot = Math.min(Math.max(raw, 0), total - 1);

  const start = new Date(dayStart.getTime() + (from + slot * freq) * 60_000);
  const end = new Date(start.getTime() + freq * 60_000);

  return { index: slot + 1, total, start: start.toISOString(), end: end.toISOString() };
}
