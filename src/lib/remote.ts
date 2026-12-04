import {
  Checkpoint, CheckMethod, DayRound, Finding, Incident, KeyLoan, LogEntry, LogKind, Role, ScanResult,
  Severity, Site, Staff, Visit,
} from './types';
import { supabase, TABLES } from './supabase';

/**
 * Lecturas contra Supabase: catálogo y operación.
 *
 * La app funciona sin red: estas funciones devuelven `null` (o arreglo vacío)
 * cuando no hay backend, no hay sesión o la consulta falla, y el llamador se
 * queda con lo que ya tiene guardado en el dispositivo. Nunca inventan filas:
 * si la base está vacía, el arreglo viene vacío y la pantalla muestra su
 * estado vacío.
 */

export type RemoteProfile = {
  id: string;
  fullName: string;
  employeeNo: string;
  role: Role;
  siteId: string | null;
  active: boolean;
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

const optNum = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const text = (value: unknown, fallback = '') =>
  value === null || value === undefined ? fallback : String(value);

const asMethod = (value: unknown): CheckMethod =>
  value === 'nfc' || value === 'gps' ? value : 'qr';

const asRole = (value: unknown): Role =>
  value === 'admin' || value === 'supervisor' ? value : 'guardia';

const asSeverity = (value: unknown): Severity =>
  value === 'baja' || value === 'alta' || value === 'critica' ? value : 'media';

const asIncidentStatus = (value: unknown): Incident['status'] =>
  value === 'cerrado' || value === 'en_proceso' ? value : 'abierto';

const asLogKind = (value: unknown): LogKind =>
  value === 'consigna' || value === 'entrega' ? value : 'novedad';

const asRoundStatus = (value: unknown): DayRound['status'] =>
  value === 'completada' || value === 'vencida' || value === 'pendiente' ? value : 'en_curso';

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
  lat: optNum(row.lat),
  lng: optNum(row.lng),
  radiusM: optNum(row.radius_m),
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
    .select('id,code,name,zone,method,risk,requires_photo,checklist,lat,lng,radius_m,map_x,map_y,order_index')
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
    .select('id,name,window_start,window_end,frequency_min')
    .eq('site_id', siteId)
    .eq('active', true)
    .order('window_start', { ascending: true })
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
    .select('id,full_name,employee_no,role,site_id,active')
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
    active: row.active !== false,
  };
}

/** Perfil por número de empleado (para mapear los ids locales de la cola). */
export async function fetchProfileByEmployee(employeeNo: string): Promise<RemoteProfile | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from(TABLES.profiles)
    .select('id,full_name,employee_no,role,site_id,active')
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
    active: row.active !== false,
  };
}

/* -------------------------------------------------------------------------- */
/* Operación real del sitio (no hay datos de ejemplo en ninguna pantalla)      */
/* -------------------------------------------------------------------------- */

/** Personal del sitio tal como está en `profiles`. */
export async function fetchStaff(siteId: string): Promise<Staff[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.profiles)
    .select('id,full_name,employee_no,role,active')
    .eq('site_id', siteId)
    .order('full_name', { ascending: true });
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    fullName: String(row.full_name ?? 'Usuario'),
    employeeNo: String(row.employee_no ?? '—'),
    role: asRole(row.role),
    active: row.active !== false,
  }));
}

export async function fetchIncidents(siteId: string, limit = 50): Promise<Incident[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.incidents)
    .select('id,folio,category,severity,description,checkpoint_id,photo_url,created_at,status,guard_name,assigned_to')
    .eq('site_id', siteId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    folio: text(row.folio, '—'),
    category: text(row.category, 'Incidente'),
    severity: asSeverity(row.severity),
    description: text(row.description),
    checkpointId: row.checkpoint_id ? String(row.checkpoint_id) : undefined,
    photo: row.photo_url ? String(row.photo_url) : undefined,
    createdAt: text(row.created_at, new Date().toISOString()),
    status: asIncidentStatus(row.status),
    guardName: text(row.guard_name, 'Sin autor'),
    assignedTo: row.assigned_to ? String(row.assigned_to) : undefined,
    synced: true,
  }));
}

export async function fetchFindings(siteId: string): Promise<Finding[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.findings)
    .select('id,area,description,responsible,due_at,status,photo_url')
    .eq('site_id', siteId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    area: text(row.area, '—'),
    description: text(row.description),
    responsible: text(row.responsible, '—'),
    dueAt: text(row.due_at),
    status: row.status === 'cerrado' ? 'cerrado' : 'abierto',
    photo: row.photo_url ? String(row.photo_url) : undefined,
  }));
}

export async function fetchLogEntries(siteId: string, limit = 60): Promise<LogEntry[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.logEntries)
    .select('id,kind,text,author,created_at,shift')
    .eq('site_id', siteId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    kind: asLogKind(row.kind),
    text: text(row.text),
    author: text(row.author, 'Sin autor'),
    createdAt: text(row.created_at, new Date().toISOString()),
    shift: text(row.shift, '—'),
    synced: true,
  }));
}

export async function fetchVisits(siteId: string, limit = 60): Promise<Visit[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.visits)
    .select('id,name,company,plate,badge,host,purpose,in_at,out_at,photo_url')
    .eq('site_id', siteId)
    .order('in_at', { ascending: false })
    .limit(limit);
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    name: text(row.name, '—'),
    company: text(row.company, '—'),
    plate: row.plate ? String(row.plate) : undefined,
    badge: text(row.badge, '—'),
    host: text(row.host, '—'),
    purpose: text(row.purpose, '—'),
    inAt: text(row.in_at, new Date().toISOString()),
    outAt: row.out_at ? String(row.out_at) : undefined,
    photo: row.photo_url ? String(row.photo_url) : undefined,
  }));
}

export async function fetchKeyLoans(siteId: string): Promise<KeyLoan[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.keys)
    .select('id,key_name,holder,out_at,in_at')
    .eq('site_id', siteId)
    .order('out_at', { ascending: false })
    .limit(60);
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    keyName: text(row.key_name, '—'),
    holder: text(row.holder, '—'),
    outAt: text(row.out_at, new Date().toISOString()),
    inAt: row.in_at ? String(row.in_at) : undefined,
  }));
}

/** Rondas del sitio con ventana dentro del rango pedido (por defecto hoy). */
export async function fetchDayRounds(siteId: string, fromIso: string, toIso: string): Promise<DayRound[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(TABLES.rounds)
    .select('id,guard_id,round_index,status,window_start,window_end')
    .eq('site_id', siteId)
    .gte('window_start', fromIso)
    .lt('window_start', toIso)
    .order('window_start', { ascending: true });
  if (error || !data?.length) return [];
  return (data as Row[]).map((row) => ({
    id: String(row.id),
    guardId: row.guard_id ? String(row.guard_id) : null,
    index: num(row.round_index, 1),
    status: asRoundStatus(row.status),
    windowStart: text(row.window_start),
    windowEnd: text(row.window_end),
  }));
}

const toScan = (row: Row): ScanResult => ({
  checkpointId: String(row.checkpoint_id),
  scannedAt: text(row.scanned_at, new Date().toISOString()),
  serverTime: row.server_time ? String(row.server_time) : undefined,
  method: asMethod(row.method),
  gpsOk: Boolean(row.gps_ok),
  distanceM: optNum(row.distance_m),
  photo: row.photo_url ? String(row.photo_url) : undefined,
  note: row.note ? String(row.note) : undefined,
  checklist: (row.checklist as Record<string, boolean>) ?? {},
  guardId: row.guard_id ? String(row.guard_id) : '',
  roundId: String(row.round_id ?? ''),
});

/** Escaneos de las rondas indicadas (lo que ya está en el servidor). */
export async function fetchScansForRounds(roundIds: string[]): Promise<ScanResult[]> {
  const sb = supabase();
  if (!sb || !roundIds.length) return [];
  const { data, error } = await sb
    .from(TABLES.scans)
    .select('round_id,checkpoint_id,guard_id,scanned_at,server_time,method,gps_ok,distance_m,photo_url,note,checklist')
    .in('round_id', roundIds)
    .order('scanned_at', { ascending: true });
  if (error || !data?.length) return [];
  return (data as Row[]).map(toScan);
}

/** Escaneos de una ronda concreta. */
export async function fetchRoundScans(roundId: string): Promise<ScanResult[]> {
  return fetchScansForRounds([roundId]);
}

/** Inicio y fin del día local, en ISO (para filtrar "hoy"). */
/**
 * Día del formato: arranca a las 04:00 y cierra a las 04:00 del día siguiente,
 * porque el último recorrido (24:00) corre de medianoche a 4 de la mañana y
 * pertenece a la hoja del día anterior.
 */
export function dayBounds(now = new Date()) {
  const start = new Date(now);
  start.setHours(4, 0, 0, 0);
  if (now.getTime() < start.getTime()) start.setDate(start.getDate() - 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map((part) => Number(part));
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
};

/**
 * Ventana de la ronda que toca ahora, calculada con la frecuencia de la ruta.
 * Con frecuencia de 240 min y ventana 04:00–24:00 salen los 6 recorridos del
 * formato NAF-GL-EHS-031: 04:00, 08:00, 12:00, 16:00, 20:00 y 24:00.
 */
export function roundWindow(
  route: Pick<RemoteRoute, 'windowStart' | 'windowEnd' | 'frequencyMin'>,
  now = new Date(),
) {
  const freq = Math.max(15, route.frequencyMin || 120);
  const from = minutesOf(route.windowStart);
  const to = minutesOf(route.windowEnd);
  // '24:00' cierra el día: el recorrido que arranca a medianoche cuenta como 24:00.
  const last = to >= 1440 && from > 0 ? 1440 : to - 1;
  const total = Math.max(1, Math.floor(Math.max(0, last - from) / freq) + 1);

  // Ancla en la hora del primer recorrido. Antes de esa hora seguimos en la hoja
  // del día anterior, cuyo último recorrido es el de 24:00.
  const anchor = new Date(now);
  anchor.setHours(0, 0, 0, 0);
  anchor.setMinutes(from);
  if (now.getTime() < anchor.getTime()) anchor.setDate(anchor.getDate() - 1);

  const minsNow = (now.getTime() - anchor.getTime()) / 60_000;
  const raw = Math.floor(minsNow / freq);
  const slot = Math.min(Math.max(raw, 0), total - 1);

  const start = new Date(anchor.getTime() + slot * freq * 60_000);
  const end = new Date(start.getTime() + freq * 60_000);

  return { index: slot + 1, total, start: start.toISOString(), end: end.toISOString() };
}
