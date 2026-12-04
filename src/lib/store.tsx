import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Checkpoint, DayRound, Finding, Guard, GuardRef, Incident, KeyLoan, LogEntry, LogKind, Role, Round, RoundRef,
  ScanResult, Severity, Site, Staff, Visit,
} from './types';
import { CHECKPOINTS, SITE } from './seed';
import { enqueue, flush, pendingCount, subscribeOutbox } from './queue';
import { isBackendConfigured, supabase } from './supabase';
import { emailForEmployee, guardFromProfile } from './auth';
import {
  RemoteProfile, RemoteRoute, dayBounds, fetchCheckpoints, fetchDayRounds, fetchFindings, fetchIncidents,
  fetchKeyLoans, fetchLogEntries, fetchProfile, fetchRoute, fetchScansForRounds, fetchSite, fetchStaff,
  fetchVisits, roundWindow,
} from './remote';
import { clearIdMap } from './ids';

const STATE_KEY = 'rondex.state.v3';
const SESSION_KEY = 'rondex.session.v2';

type AppState = {
  site: Site;
  checkpoints: Checkpoint[];
  round: Round;
  incidents: Incident[];
  findings: Finding[];
  log: LogEntry[];
  visits: Visit[];
  keys: KeyLoan[];
  /** Personal real del sitio, desde `profiles`. */
  staff: Staff[];
  /** Rondas de hoy en el servidor (de todos los guardias). */
  dayRounds: DayRound[];
  /** Escaneos de hoy en el servidor (de todos los guardias). */
  dayScans: ScanResult[];
};

type LoginResult = { ok: boolean; role?: Role; error?: string };

type Ctx = {
  ready: boolean;
  session: Guard | null;
  site: Site;
  state: AppState;
  checkpoints: Checkpoint[];
  staff: Staff[];
  /** De dónde salió el catálogo que se está mostrando. */
  source: 'local' | 'supabase';
  refreshing: boolean;
  pending: number;
  online: boolean;
  login: (identifier: string, secret: string) => Promise<LoginResult>;
  logout: () => void;
  refresh: () => Promise<void>;
  scanCheckpoint: (checkpointId: string, data: Partial<ScanResult>) => void;
  addIncident: (data: { category: string; severity: Severity; description: string; checkpointId?: string; photo?: string }) => Incident;
  addLog: (kind: LogKind, text: string) => void;
  addVisit: (data: { name: string; company: string; plate?: string; host: string; purpose: string; photo?: string }) => void;
  checkoutVisit: (id: string) => void;
  toggleKey: (id: string) => void;
  sendSos: (data: { location?: string; lat?: number; lng?: number }) => void;
  finishRound: () => void;
  startRound: () => void;
  sync: () => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return ctx;
}

/**
 * Ventana de 4 h que corresponde a la hora actual, mientras llega la ruta del
 * servidor: los 6 recorridos del formato NAF-GL-EHS-031 (04:00 a 24:00).
 */
function localWindow(now = new Date()) {
  const anchor = new Date(now);
  anchor.setHours(4, 0, 0, 0);
  if (now.getTime() < anchor.getTime()) anchor.setDate(anchor.getDate() - 1);
  const slot = Math.min(Math.max(Math.floor((now.getTime() - anchor.getTime()) / (4 * 3600_000)), 0), 5);
  const start = new Date(anchor.getTime() + slot * 4 * 3600_000);
  const end = new Date(start.getTime() + 4 * 3600_000);
  return { index: slot + 1, total: 6, start: start.toISOString(), end: end.toISOString() };
}

function emptyRound(checkpointIds: string[], now = new Date()): Round {
  const w = localWindow(now);
  const stamp = w.start.slice(0, 10).replace(/-/g, '');
  return {
    id: `r-${w.index}-${stamp}`,
    name: `Ronda general · Ronda ${w.index}`,
    index: w.index,
    total: w.total,
    windowStart: w.start,
    windowEnd: w.end,
    status: 'en_curso',
    checkpointIds,
    scans: [],
  };
}

const initial = (): AppState => ({
  site: SITE,
  checkpoints: CHECKPOINTS,
  round: emptyRound(CHECKPOINTS.map((c) => c.id)),
  incidents: [],
  findings: [],
  log: [],
  visits: [],
  keys: [],
  staff: [],
  dayRounds: [],
  dayScans: [],
});

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

const sameInstant = (a: string, b: string) => {
  const ta = new Date(a).getTime();
  const tb = new Date(b).getTime();
  return Number.isFinite(ta) && Number.isFinite(tb) && ta === tb;
};

/**
 * Ajusta la ronda local a la ruta que viene de Supabase.
 * Si la ventana sigue siendo la misma se conservan los escaneos capturados;
 * si ya cambió de ventana se arranca una ronda limpia.
 */
function applyRoute(prev: Round, route: RemoteRoute, checkpoints: Checkpoint[]): Round {
  const window = roundWindow(route);
  const inCatalog = route.checkpointIds.filter((id) => checkpoints.some((c) => c.id === id));
  const order = inCatalog.length ? inCatalog : checkpoints.map((c) => c.id);
  const sameWindow = prev.index === window.index && sameInstant(prev.windowStart, window.start);
  const name = `${route.name} · Ronda ${window.index}`;

  if (sameWindow && sameIds(prev.checkpointIds, order)) {
    return { ...prev, name, total: window.total, windowEnd: window.end };
  }

  return {
    id: `r-${window.index}-${window.start.slice(0, 10).replace(/-/g, '')}`,
    name,
    index: window.index,
    total: window.total,
    windowStart: window.start,
    windowEnd: window.end,
    status: 'en_curso',
    checkpointIds: order,
    scans: sameWindow ? prev.scans.filter((s) => order.includes(s.checkpointId)) : [],
  };
}

/** Lo que ya está en el servidor manda; lo capturado sin red se conserva. */
function mergeScans(local: ScanResult[], remote: ScanResult[]): ScanResult[] {
  const seen = new Set(remote.map((s) => s.checkpointId));
  const pending = local.filter((s) => !seen.has(s.checkpointId)).map((s) => ({ ...s, offline: true }));
  return [...remote, ...pending].sort((a, b) => a.scannedAt.localeCompare(b.scannedAt));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Guard | null>(null);
  const [state, setState] = useState<AppState>(initial);
  const [source, setSource] = useState<'local' | 'supabase'>('local');
  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const hydrated = useRef(false);
  const stateRef = useRef(state);
  const sessionRef = useRef<Guard | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const saveSession = useCallback(async (account: Guard | null) => {
    setSession(account);
    sessionRef.current = account;
    if (account) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(account)).catch(() => undefined);
    else await AsyncStorage.removeItem(SESSION_KEY).catch(() => undefined);
  }, []);

  /** Trae sitio, catálogo, ruta, personal y operación del día; si falla, sigue lo local. */
  const refresh = useCallback(async () => {
    if (!isBackendConfigured) return;
    setRefreshing(true);
    try {
      const sb = supabase();
      // Sin sesión no se consulta nada: RLS responde 401 y solo hace ruido.
      const session = await sb?.auth.getSession().catch(() => null);
      if (sb && !session?.data.session) return;

      const remoteSite = await fetchSite();
      if (!remoteSite) return;

      let profile: RemoteProfile | null = null;
      if (sb) {
        const { data: auth } = await sb.auth.getUser();
        if (auth.user) profile = await fetchProfile(auth.user.id);
      }

      // Un usuario desactivado por el administrador pierde el acceso de inmediato.
      if (profile && !profile.active) {
        await sb?.auth.signOut().catch(() => undefined);
        await saveSession(null);
        return;
      }

      if (profile) {
        const account = guardFromProfile({
          id: profile.id,
          fullName: profile.fullName,
          employeeNo: profile.employeeNo,
          role: profile.role,
          email: sessionRef.current?.email,
        });
        await saveSession(account);
      }

      const [checkpoints, route] = await Promise.all([
        fetchCheckpoints(remoteSite.id),
        fetchRoute(remoteSite.id),
      ]);
      if (!checkpoints.length) return;

      const { from, to } = dayBounds();
      const [staff, incidents, findings, log, visits, keys, rounds] = await Promise.all([
        fetchStaff(remoteSite.id),
        fetchIncidents(remoteSite.id),
        fetchFindings(remoteSite.id),
        fetchLogEntries(remoteSite.id),
        fetchVisits(remoteSite.id),
        fetchKeyLoans(remoteSite.id),
        fetchDayRounds(remoteSite.id, from, to),
      ]);
      const scans = await fetchScansForRounds(rounds.map((r) => r.id));

      const guardId = profile?.id ?? sessionRef.current?.id;

      setState((prev) => {
        const round = route ? applyRoute(prev.round, route, checkpoints) : prev.round;
        const ownRound = rounds.find(
          (r) => r.guardId === guardId && sameInstant(r.windowStart, round.windowStart),
        );
        const ownScans = ownRound ? scans.filter((s) => s.roundId === ownRound.id) : [];

        return {
          ...prev,
          site: remoteSite,
          checkpoints,
          staff,
          incidents,
          findings,
          log,
          visits,
          keys,
          dayRounds: rounds,
          dayScans: scans,
          round: {
            ...round,
            status: ownRound?.status ?? round.status,
            scans: mergeScans(round.scans, ownScans),
          },
        };
      });
      setSource('supabase');
    } catch {
      /* sin red o sin permisos: se queda el catálogo guardado */
    } finally {
      setRefreshing(false);
    }
  }, [saveSession]);

  // Restaurar estado local y sesión (offline-first)
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STATE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<AppState>;
          // Solo se restaura la operación de hoy: nada de días anteriores.
          const { from, to } = dayBounds();
          const today = (iso?: string) => Boolean(iso && iso >= from && iso < to);
          setState((prev) => ({
            ...prev,
            ...saved,
            site: saved.site ?? prev.site,
            checkpoints: saved.checkpoints?.length ? saved.checkpoints : prev.checkpoints,
            round: saved.round ?? prev.round,
            staff: saved.staff ?? [],
            dayRounds: (saved.dayRounds ?? []).filter((r) => today(r.windowStart)),
            dayScans: (saved.dayScans ?? []).filter((s) => today(s.scannedAt)),
          }));
        }
        const savedSession = await AsyncStorage.getItem(SESSION_KEY);
        if (savedSession) {
          const account = JSON.parse(savedSession) as Guard;
          if (account?.id) {
            setSession(account);
            sessionRef.current = account;
          }
        }
      } catch {
        /* sin estado guardado: se arranca vacío */
      } finally {
        hydrated.current = true;
        setReady(true);
      }
      setPending(await pendingCount());
      refresh().catch(() => undefined);
    })();
    const unsub = subscribeOutbox(setPending);
    return () => {
      unsub();
    };
  }, [refresh]);

  // Persistir cada cambio
  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STATE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [state]);

  /**
   * Inicio de sesión contra Supabase Auth.
   * El número de empleado se traduce a `empleado.<número>@naf.mx`; el
   * administrador y el supervisor pueden entrar con su correo real.
   */
  const login = useCallback(async (identifier: string, secret: string): Promise<LoginResult> => {
    const id = identifier.trim();
    const pass = secret;
    if (!id || !pass) return { ok: false, error: 'Captura tus credenciales' };

    const sb = supabase();
    if (!sb) return { ok: false, error: 'Sin conexión con el servidor. Conéctate a internet para iniciar sesión.' };

    const email = id.includes('@') ? id.toLowerCase() : emailForEmployee(id);
    const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
    if (error) {
      const offline = /fetch|network|timeout|Failed to fetch/i.test(error.message);
      return {
        ok: false,
        error: offline
          ? 'Sin conexión con el servidor. Revisa tu red e intenta de nuevo.'
          : 'Credenciales incorrectas',
      };
    }
    if (!data.user) return { ok: false, error: 'Credenciales incorrectas' };

    const profile = await fetchProfile(data.user.id);
    if (!profile) {
      await sb.auth.signOut().catch(() => undefined);
      return { ok: false, error: 'Tu usuario no tiene perfil en Rondex. Pide al administrador que te registre.' };
    }
    if (!profile.active) {
      await sb.auth.signOut().catch(() => undefined);
      return { ok: false, error: 'Tu usuario está desactivado. Habla con el administrador.' };
    }

    const account = guardFromProfile({
      id: profile.id,
      fullName: profile.fullName,
      employeeNo: profile.employeeNo,
      role: profile.role,
      email: data.user.email ?? undefined,
    });
    await saveSession(account);
    await refresh();
    return { ok: true, role: account.role };
  }, [refresh, saveSession]);

  const logout = useCallback(() => {
    saveSession(null).catch(() => undefined);
    supabase()?.auth.signOut().catch(() => undefined);
    clearIdMap().catch(() => undefined);
  }, [saveSession]);

  const guardRef = useCallback((): GuardRef | undefined => {
    const current = sessionRef.current;
    return current ? { localId: current.id, employeeNo: current.employeeNo } : undefined;
  }, []);

  const roundRef = useCallback((): RoundRef => {
    const round = stateRef.current.round;
    return {
      localId: round.id,
      index: round.index,
      windowStart: round.windowStart,
      windowEnd: round.windowEnd,
    };
  }, []);

  const scanCheckpoint = useCallback<Ctx['scanCheckpoint']>((checkpointId, data) => {
    const round = stateRef.current.round;
    const guardId = sessionRef.current?.id ?? '';
    const cp = stateRef.current.checkpoints.find((c) => c.id === checkpointId);
    const scan: ScanResult = {
      checkpointId,
      scannedAt: new Date().toISOString(),
      method: data.method ?? cp?.method ?? 'qr',
      gpsOk: data.gpsOk ?? false,
      distanceM: data.distanceM,
      photo: data.photo,
      note: data.note,
      checklist: data.checklist ?? {},
      guardId,
      roundId: round.id,
      offline: true,
    };

    const prev = stateRef.current;
    const scans = [...prev.round.scans.filter((s) => s.checkpointId !== checkpointId), scan]
      .sort((a, b) => a.scannedAt.localeCompare(b.scannedAt));

    setState({ ...prev, round: { ...prev.round, scans } });

    enqueue('scan', {
      round: roundRef(),
      guard: guardRef(),
      checkpoint_id: checkpointId,
      scanned_at: scan.scannedAt,
      method: scan.method,
      gps_ok: scan.gpsOk,
      distance_m: scan.distanceM ?? null,
      photo_url: scan.photo ?? null,
      note: scan.note ?? null,
      checklist: scan.checklist,
    }).catch(() => undefined);
  }, [guardRef, roundRef]);

  const addIncident = useCallback<Ctx['addIncident']>((data) => {
    const now = new Date();
    const incident: Incident = {
      id: `i-${now.getTime()}`,
      folio: `INC-${now.getFullYear()}-${String(now.getTime()).slice(-4)}`,
      category: data.category,
      severity: data.severity,
      description: data.description,
      checkpointId: data.checkpointId,
      photo: data.photo,
      createdAt: now.toISOString(),
      status: 'abierto',
      guardName: sessionRef.current?.name ?? 'Sin sesión',
      synced: false,
    };
    const prev = stateRef.current;
    setState({ ...prev, incidents: [incident, ...prev.incidents] });
    enqueue('incident', {
      guard: guardRef(),
      folio: incident.folio,
      category: incident.category,
      severity: incident.severity,
      description: incident.description,
      checkpoint_id: incident.checkpointId ?? null,
      photo_url: incident.photo ?? null,
      created_at: incident.createdAt,
      status: 'abierto',
      guard_name: incident.guardName,
    }).catch(() => undefined);
    return incident;
  }, [guardRef]);

  const addLog = useCallback((kind: LogKind, text: string) => {
    const entry: LogEntry = {
      id: `l-${Date.now()}`,
      kind,
      text,
      author: sessionRef.current?.name ?? 'Sin sesión',
      createdAt: new Date().toISOString(),
      shift: sessionRef.current?.shift ?? 'Turno',
      synced: false,
    };
    const prev = stateRef.current;
    setState({ ...prev, log: [entry, ...prev.log] });
    enqueue('log', {
      guard: guardRef(),
      kind: entry.kind,
      text: entry.text,
      author: entry.author,
      created_at: entry.createdAt,
      shift: entry.shift,
    }).catch(() => undefined);
  }, [guardRef]);

  const addVisit = useCallback<Ctx['addVisit']>((data) => {
    const now = new Date();
    const used = stateRef.current.visits
      .map((v) => Number(String(v.badge ?? '').replace(/\D/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);
    const nextBadge = used.length ? Math.max(...used) + 1 : 101;

    const visit: Visit = {
      id: `v-${now.getTime()}`,
      name: data.name,
      company: data.company,
      plate: data.plate,
      badge: `V-${nextBadge}`,
      host: data.host,
      purpose: data.purpose,
      inAt: now.toISOString(),
      photo: data.photo,
    };
    const prev = stateRef.current;
    setState({ ...prev, visits: [visit, ...prev.visits] });
    enqueue('visit', {
      name: visit.name,
      company: visit.company,
      plate: visit.plate ?? null,
      badge: visit.badge,
      host: visit.host,
      purpose: visit.purpose,
      in_at: visit.inAt,
    }).catch(() => undefined);
  }, []);

  const checkoutVisit = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      visits: prev.visits.map((v) => (v.id === id ? { ...v, outAt: new Date().toISOString() } : v)),
    }));
  }, []);

  const toggleKey = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      keys: prev.keys.map((k) =>
        k.id === id ? { ...k, inAt: k.inAt ? undefined : new Date().toISOString() } : k,
      ),
    }));
  }, []);

  const sendSos = useCallback<Ctx['sendSos']>((data) => {
    enqueue('sos', {
      guard: guardRef(),
      guard_name: sessionRef.current?.name ?? 'Sin sesión',
      lat: data.lat ?? null,
      lng: data.lng ?? null,
      location: data.location ?? null,
      created_at: new Date().toISOString(),
    }).catch(() => undefined);
  }, [guardRef]);

  const finishRound = useCallback(() => {
    setState((prev) => ({ ...prev, round: { ...prev.round, status: 'completada' } }));
  }, []);

  const startRound = useCallback(() => {
    setState((prev) => ({ ...prev, round: { ...prev.round, status: 'en_curso', scans: [] } }));
  }, []);

  const sync = useCallback(async () => {
    const res = await flush();
    setOnline(!res.failed);
    setPending(await pendingCount());
    if (!res.skipped) await refresh();
  }, [refresh]);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      session,
      site: state.site,
      state,
      checkpoints: state.checkpoints,
      staff: state.staff,
      source,
      refreshing,
      pending,
      online,
      login,
      logout,
      refresh,
      scanCheckpoint,
      addIncident,
      addLog,
      addVisit,
      checkoutVisit,
      toggleKey,
      sendSos,
      finishRound,
      startRound,
      sync,
    }),
    [ready, session, state, source, refreshing, pending, online, login, logout, refresh, scanCheckpoint, addIncident, addLog, addVisit, checkoutVisit, toggleKey, sendSos, finishRound, startRound, sync],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
