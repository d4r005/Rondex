import AsyncStorage from '@react-native-async-storage/async-storage';
import { GuardRef, RoundRef } from './types';
import { supabase, TABLES } from './supabase';
import { fetchProfileByEmployee, fetchSite } from './remote';

/**
 * Traducción de ids locales a uuid de Supabase.
 *
 * La app captura con ids locales ('u-guard', 'r-3-20261204'): son los que
 * existen sin red. Al vaciar la cola hay que cambiarlos por los uuid reales de
 * `profiles`, `rounds` y `sites`, que es lo que esperan las columnas uuid.
 * El mapeo se guarda en el dispositivo para no repetir la consulta.
 */

const KEY = 'rondex.ids.v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type IdMap = {
  siteId?: string;
  routeId?: string;
  guards: Record<string, string>;
  rounds: Record<string, string>;
};

const empty = (): IdMap => ({ guards: {}, rounds: {} });

let cache: IdMap | null = null;

export const isUuid = (value?: string | null): value is string => Boolean(value && UUID.test(value));

async function load(): Promise<IdMap> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<IdMap>) : null;
    cache = {
      siteId: parsed?.siteId,
      routeId: parsed?.routeId,
      guards: parsed?.guards ?? {},
      rounds: parsed?.rounds ?? {},
    };
  } catch {
    cache = empty();
  }
  return cache;
}

async function save(map: IdMap): Promise<IdMap> {
  cache = map;
  await AsyncStorage.setItem(KEY, JSON.stringify(map)).catch(() => undefined);
  return map;
}

/** uuid del sitio (PL-01). */
export async function siteId(): Promise<string | null> {
  const map = await load();
  if (isUuid(map.siteId)) return map.siteId;
  const site = await fetchSite();
  if (!site) return null;
  await save({ ...map, siteId: site.id });
  return site.id;
}

/** uuid de la ruta activa, para colgarla de la ronda. */
export async function routeId(): Promise<string | null> {
  const map = await load();
  if (isUuid(map.routeId)) return map.routeId;
  const sb = supabase();
  const site = await siteId();
  if (!sb || !site) return null;
  const { data, error } = await sb
    .from(TABLES.routes)
    .select('id')
    .eq('site_id', site)
    .eq('active', true)
    .limit(1);
  if (error || !data?.length) return null;
  const id = String((data[0] as { id: string }).id);
  await save({ ...map, routeId: id });
  return id;
}

/**
 * uuid del perfil del guardia. Si la sesión ya trae el uuid del perfil se usa
 * tal cual; si no, se busca por número de empleado.
 */
export async function guardId(ref?: GuardRef): Promise<string | null> {
  if (!ref) return null;
  if (isUuid(ref.localId)) return ref.localId;

  const map = await load();
  if (isUuid(map.guards[ref.localId])) return map.guards[ref.localId];

  if (ref.employeeNo) {
    const profile = await fetchProfileByEmployee(ref.employeeNo);
    if (profile) {
      await save({ ...map, guards: { ...map.guards, [ref.localId]: profile.id } });
      return profile.id;
    }
  }

  return null;
}

/**
 * uuid de la ronda. Si la ventana ya está registrada se reutiliza; si no, se
 * crea. Así el reintento de la cola no duplica rondas ni pierde escaneos.
 */
export async function roundId(ref: RoundRef, guard?: GuardRef): Promise<string | null> {
  const map = await load();
  // La misma ronda local ('r-3-20261204') puede ser de otro guardia: la clave
  // lleva el guardia para no reutilizar la ronda equivocada.
  const key = `${ref.localId}|${guard?.localId ?? '-'}`;
  if (isUuid(map.rounds[key])) return map.rounds[key];

  const sb = supabase();
  if (!sb) return null;

  const site = await siteId();
  if (!site) return null;
  const guardUuid = await guardId(guard);

  let query = sb
    .from(TABLES.rounds)
    .select('id')
    .eq('round_index', ref.index)
    .eq('window_start', ref.windowStart)
    .limit(1);
  query = guardUuid ? query.eq('guard_id', guardUuid) : query.is('guard_id', null);

  const { data: found } = await query;
  if (found?.length) {
    const id = String((found[0] as { id: string }).id);
    await save({ ...map, rounds: { ...map.rounds, [key]: id } });
    return id;
  }

  const { data: created, error } = await sb
    .from(TABLES.rounds)
    .insert({
      site_id: site,
      route_id: await routeId(),
      guard_id: guardUuid,
      round_index: ref.index,
      status: 'en_curso',
      window_start: ref.windowStart,
      window_end: ref.windowEnd,
    })
    .select('id')
    .limit(1);

  if (error || !created?.length) return null;

  const id = String((created[0] as { id: string }).id);
  await save({ ...map, rounds: { ...map.rounds, [key]: id } });
  return id;
}

/** Olvida el mapeo (al cerrar sesión de otro usuario o cambiar de proyecto). */
export async function clearIdMap() {
  cache = empty();
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
