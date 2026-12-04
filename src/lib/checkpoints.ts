import { Checkpoint, CheckMethod, ChecklistItem } from './types';
import { supabase, TABLES } from './supabase';

/**
 * Administración de los puntos de la ronda.
 *
 * Los puntos viven en `checkpoints` (con su `order_index`) y el orden de la
 * ronda en `route_checkpoints`. Aquí se mantienen los dos para que lo que se
 * edita en la app sea exactamente lo que recorre el guardia.
 */

export type AdminCheckpoint = Checkpoint & { active: boolean; orderIndex: number };

export type CheckpointInput = {
  id?: string;
  code: string;
  name: string;
  zone: string;
  method: CheckMethod;
  risk: 1 | 2 | 3;
  radiusM: number;
  requiresPhoto: boolean;
  checklist: string[];
  lat?: number | null;
  lng?: number | null;
  x?: number;
  y?: number;
};

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

type Row = Record<string, unknown>;

const fail = (error: string): Result<never> => ({ ok: false, error });

/**
 * Id del punto. La columna `checkpoints.id` es texto sin default, así que el
 * id se genera aquí (uuid v4 en texto: sirve igual si la columna fuera uuid).
 */
function newId(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i += 1) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += hex[(Math.floor(Math.random() * 4) + 8) & 0xf];
    else out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}

async function client() {
  const sb = supabase();
  if (!sb) return null;
  return sb;
}

/** Puntos del sitio, incluidos los desactivados, en el orden de la ronda. */
export async function listCheckpointsAdmin(siteId: string): Promise<Result<AdminCheckpoint[]>> {
  const sb = await client();
  if (!sb) return fail('Sin conexión con el servidor');

  const route = await sb
    .from(TABLES.routes)
    .select('id')
    .eq('site_id', siteId)
    .eq('active', true)
    .order('window_start', { ascending: true })
    .limit(1);

  const routeId = (route.data?.[0] as Row | undefined)?.id ? String((route.data![0] as Row).id) : null;

  const [points, links] = await Promise.all([
    sb
      .from(TABLES.checkpoints)
      .select('id,code,name,zone,method,risk,requires_photo,checklist,lat,lng,radius_m,map_x,map_y,order_index,active')
      .eq('site_id', siteId)
      .order('order_index', { ascending: true }),
    routeId
      ? sb.from(TABLES.routeCheckpoints).select('checkpoint_id,order_index').eq('route_id', routeId)
      : Promise.resolve({ data: [], error: null } as { data: Row[]; error: null }),
  ]);

  if (points.error) return fail(points.error.message);

  const order = new Map<string, number>();
  for (const link of (links.data ?? []) as Row[]) {
    order.set(String(link.checkpoint_id), Number(link.order_index ?? 0));
  }

  const list = ((points.data ?? []) as Row[]).map((row): AdminCheckpoint => {
    const id = String(row.id);
    const checklist = Array.isArray(row.checklist) ? (row.checklist as ChecklistItem[]) : [];
    return {
      id,
      code: String(row.code ?? ''),
      name: String(row.name ?? ''),
      zone: String(row.zone ?? ''),
      method: (String(row.method ?? 'qr') as CheckMethod) ?? 'qr',
      risk: (Number(row.risk ?? 2) as 1 | 2 | 3) ?? 2,
      requiresPhoto: Boolean(row.requires_photo),
      checklist,
      x: Number(row.map_x ?? 50),
      y: Number(row.map_y ?? 50),
      lat: row.lat === null || row.lat === undefined ? undefined : Number(row.lat),
      lng: row.lng === null || row.lng === undefined ? undefined : Number(row.lng),
      radiusM: row.radius_m === null || row.radius_m === undefined ? 25 : Number(row.radius_m),
      active: row.active !== false,
      orderIndex: order.get(id) ?? Number(row.order_index ?? 0),
    };
  });

  list.sort((a, b) => a.orderIndex - b.orderIndex || a.code.localeCompare(b.code));
  return { ok: true, data: list };
}

/** Ids estables para el checklist: conserva el de los puntos que ya existían. */
function toChecklist(labels: string[], previous: ChecklistItem[] = []): ChecklistItem[] {
  return labels
    .map((label, i) => {
      const found = previous.find((p) => p.label.trim().toLowerCase() === label.trim().toLowerCase());
      return { id: found?.id ?? `c${i + 1}`, label: label.trim(), critical: found?.critical ?? false };
    })
    .filter((item) => item.label.length > 0);
}

async function activeRouteId(siteId: string): Promise<string | null> {
  const sb = await client();
  if (!sb) return null;
  const { data } = await sb
    .from(TABLES.routes)
    .select('id')
    .eq('site_id', siteId)
    .eq('active', true)
    .order('window_start', { ascending: true })
    .limit(1);
  const row = data?.[0] as Row | undefined;
  return row?.id ? String(row.id) : null;
}

/** Escribe el orden 1..n en `checkpoints` y en `route_checkpoints`. */
async function writeOrder(siteId: string, ids: string[]): Promise<void> {
  const sb = await client();
  if (!sb) return;
  const routeId = await activeRouteId(siteId);

  await Promise.all(
    ids.map((id, i) =>
      sb.from(TABLES.checkpoints).update({ order_index: i + 1 } as never).eq('id', id),
    ),
  );

  if (!routeId) return;
  await sb.from(TABLES.routeCheckpoints).delete().eq('route_id', routeId);
  if (ids.length) {
    await sb
      .from(TABLES.routeCheckpoints)
      .insert(ids.map((id, i) => ({ route_id: routeId, checkpoint_id: id, order_index: i + 1 })) as never);
  }
}

export async function createCheckpoint(siteId: string, input: CheckpointInput): Promise<Result<{ id: string }>> {
  const sb = await client();
  if (!sb) return fail('Sin conexión con el servidor');

  const current = await listCheckpointsAdmin(siteId);
  if (!current.ok) return current;
  if (current.data.some((p) => p.code.toLowerCase() === input.code.trim().toLowerCase())) {
    return fail(`Ya existe un punto con el código ${input.code.trim()}`);
  }

  const orderIndex = current.data.reduce((max, p) => Math.max(max, p.orderIndex), 0) + 1;

  const id = newId();

  const { data, error } = await sb
    .from(TABLES.checkpoints)
    .insert({
      id,
      site_id: siteId,
      code: input.code.trim(),
      name: input.name.trim(),
      zone: input.zone.trim() || 'General',
      method: input.method,
      risk: input.risk,
      requires_photo: input.requiresPhoto,
      checklist: toChecklist(input.checklist),
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      radius_m: input.radiusM,
      map_x: input.x ?? 50,
      map_y: input.y ?? 50,
      order_index: orderIndex,
      active: true,
    } as never)
    .select('id')
    .limit(1);

  if (error) return fail(error.message);
  const savedId = String((data?.[0] as Row)?.id ?? id);

  const routeId = await activeRouteId(siteId);
  if (routeId) {
    await sb.from(TABLES.routeCheckpoints).insert({ route_id: routeId, checkpoint_id: savedId, order_index: orderIndex } as never);
  }

  return { ok: true, data: { id: savedId } };
}

export async function updateCheckpoint(
  siteId: string,
  id: string,
  input: CheckpointInput,
  previousChecklist: ChecklistItem[] = [],
): Promise<Result<{ id: string }>> {
  const sb = await client();
  if (!sb) return fail('Sin conexión con el servidor');

  const { error } = await sb
    .from(TABLES.checkpoints)
    .update({
      code: input.code.trim(),
      name: input.name.trim(),
      zone: input.zone.trim() || 'General',
      method: input.method,
      risk: input.risk,
      requires_photo: input.requiresPhoto,
      checklist: toChecklist(input.checklist, previousChecklist),
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      radius_m: input.radiusM,
      // Solo se mueve en el plano cuando llega una posición nueva.
      ...(typeof input.x === 'number' ? { map_x: input.x } : {}),
      ...(typeof input.y === 'number' ? { map_y: input.y } : {}),
      active: true,
    } as never)
    .eq('id', id);

  if (error) return fail(error.message);
  return { ok: true, data: { id } };
}

/**
 * Baja de un punto. Si ya tiene verificaciones se desactiva para no romper el
 * historial; si nunca se usó, se borra de la base.
 */
export async function deleteCheckpoint(siteId: string, id: string): Promise<Result<{ mode: 'deleted' | 'deactivated' }>> {
  const sb = await client();
  if (!sb) return fail('Sin conexión con el servidor');

  const used = await sb.from(TABLES.scans).select('id').eq('checkpoint_id', id).limit(1);

  if (used.data?.length) {
    const { error } = await sb.from(TABLES.checkpoints).update({ active: false } as never).eq('id', id);
    if (error) return fail(error.message);
    const routeId = await activeRouteId(siteId);
    if (routeId) await sb.from(TABLES.routeCheckpoints).delete().eq('route_id', routeId).eq('checkpoint_id', id);
    return { ok: true, data: { mode: 'deactivated' } };
  }

  const routeId = await activeRouteId(siteId);
  if (routeId) await sb.from(TABLES.routeCheckpoints).delete().eq('route_id', routeId).eq('checkpoint_id', id);
  const { error } = await sb.from(TABLES.checkpoints).delete().eq('id', id);
  if (error) return fail(error.message);
  return { ok: true, data: { mode: 'deleted' } };
}

/** Sube o baja un punto dentro de la ronda. */
export async function moveCheckpoint(siteId: string, points: AdminCheckpoint[], id: string, dir: -1 | 1): Promise<Result<true>> {
  const ids = points.map((p) => p.id);
  const index = ids.indexOf(id);
  const target = index + dir;
  if (index < 0 || target < 0 || target >= ids.length) return { ok: true, data: true };

  [ids[index], ids[target]] = [ids[target], ids[index]];
  await writeOrder(siteId, ids);
  return { ok: true, data: true };
}

/** Vuelve a activar un punto desactivado y lo devuelve al final de la ronda. */
export async function restoreCheckpoint(siteId: string, id: string): Promise<Result<true>> {
  const sb = await client();
  if (!sb) return fail('Sin conexión con el servidor');

  const current = await listCheckpointsAdmin(siteId);
  if (!current.ok) return current;
  const orderIndex = current.data.reduce((max, p) => Math.max(max, p.orderIndex), 0) + 1;

  const { error } = await sb
    .from(TABLES.checkpoints)
    .update({ active: true, order_index: orderIndex } as never)
    .eq('id', id);
  if (error) return fail(error.message);

  const routeId = await activeRouteId(siteId);
  if (routeId) {
    await sb.from(TABLES.routeCheckpoints).insert({ route_id: routeId, checkpoint_id: id, order_index: orderIndex } as never);
  }
  return { ok: true, data: true };
}
