import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Checkpoint, Finding, Guard, GuardRef, Incident, KeyLoan, LogEntry, LogKind, Role, Round, RoundRef,
  ScanResult, Severity, Site, Visit,
} from './types';
import { CHECKPOINTS, SITE, buildDemoState } from './seed';
import { enqueue, flush, pendingCount, subscribeOutbox } from './queue';
import { isBackendConfigured, supabase } from './supabase';
import { ACCOUNTS, accountById, verifyLocal } from './auth';
import { RemoteRoute, fetchCheckpoints, fetchProfile, fetchRoute, fetchSite, roundWindow } from './remote';
import { clearIdMap } from './ids';

const STATE_KEY = 'rondex.state.v2';
const SESSION_KEY = 'rondex.session.v1';

/** Los usuarios del personal viven en Supabase Auth con este correo interno. */
export const STAFF_EMAIL_DOMAIN = 'naf.mx';
export const emailForEmployee = (employeeNo: string) =>
  `empleado.${employeeNo.trim()}@${STAFF_EMAIL_DOMAIN}`;

type AppState = {
  site: Site;
  checkpoints: Checkpoint[];
  round: Round;
  incidents: Incident[];
  findings: Finding[];
  log: LogEntry[];
  visits: Visit[];
  keys: KeyLoan[];
};

type LoginResult = { ok: boolean; role?: Role; error?: string; offline?: boolean };

type Ctx = {
  ready: boolean;
  session: Guard | null;
  site: Site;
  state: AppState;
  checkpoints: Checkpoint[];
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

const initial = (): AppState => {
  const demo = buildDemoState();
  return {
    site: SITE,
    checkpoints: CHECKPOINTS,
    round: demo.round,
    incidents: demo.incidents,
    findings: demo.findings,
    log: demo.log,
    visits: demo.visits,
    keys: demo.keys,
  };
};

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/**
 * Ajusta la ronda local a la ruta que viene de Supabase.
 * Si la ventana sigue siendo la misma se conservan los escaneos capturados;
 * si ya cambió de ventana se arranca una ronda limpia.
 */
function applyRoute(prev: Round, route: RemoteRoute, checkpoints: Checkpoint[]): Round {
  const window = roundWindow(route);
  const inCatalog = route.checkpointIds.filter((id) => checkpoints.some((c) => c.id === id));
  const order = inCatalog.length ? inCatalog : checkpoints.map((c) => c.id);
  const sameWindow = prev.index === window.index && prev.windowStart === window.start;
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

  /** Trae sitio, puntos, ruta y perfil del servidor; si falla, sigue el local. */
  const refresh = useCallback(async () => {
    if (!isBackendConfigured) return;
    setRefreshing(true);
    try {
      const remoteSite = await fetchSite();
      if (!remoteSite) return;

      const [checkpoints, route] = await Promise.all([
        fetchCheckpoints(remoteSite.id),
        fetchRoute(remoteSite.id),
      ]);

      const sb = supabase();
      let profile: Awaited<ReturnType<typeof fetchProfile>> = null;
      if (sb) {
        const { data: auth } = await sb.auth.getUser();
        if (auth.user) profile = await fetchProfile(auth.user.id);
      }

      if (profile) {
        const local = accountById(sessionRef.current?.id ?? '') ?? ACCOUNTS.find((a) => a.employeeNo === profile.employeeNo);
        const next: Guard = {
          id: profile.id,
          name: profile.fullName,
          employeeNo: profile.employeeNo,
          role: profile.role,
          shift: local?.shift ?? (profile.role === 'guardia' ? 'Turno' : 'Administración'),
          initials: local?.initials ?? profile.fullName.slice(0, 2).toUpperCase(),
        };
        setSession(next);
        await AsyncStorage.setItem(SESSION_KEY, next.id).catch(() => undefined);
      }

      if (!checkpoints.length) return;

      setState((prev) => ({
        ...prev,
        site: { ...remoteSite, address: prev.site.address },
        checkpoints,
        round: route ? applyRoute(prev.round, route, checkpoints) : prev.round,
      }));
      setSource('supabase');
    } catch {
      /* sin red o sin permisos: se queda el catálogo guardado */
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Restaurar estado local y sesión (offline-first)
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STATE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<AppState>;
          setState((prev) => ({
            ...prev,
            ...saved,
            site: saved.site ?? prev.site,
            checkpoints: saved.checkpoints?.length ? saved.checkpoints : prev.checkpoints,
            round: saved.round ?? prev.round,
          }));
        }
        const savedId = await AsyncStorage.getItem(SESSION_KEY);
        const account = savedId ? accountById(savedId) : null;
        if (account) setSession(account);
      } catch {
        /* estado demo */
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

  const login = useCallback(async (identifier: string, secret: string): Promise<LoginResult> => {
    const id = identifier.trim();
    const pass = secret.trim();
    if (!id || !pass) return { ok: false, error: 'Captura tus credenciales' };

    // Número de empleado y correo entran por el mismo Auth: el personal usa
    // empleado.<número>@naf.mx, el administrador su correo real.
    const email = id.includes('@') ? id.toLowerCase() : emailForEmployee(id);
    const sb = supabase();

    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
      if (!error && data.user) {
        const profile = await fetchProfile(data.user.id);
        const known = ACCOUNTS.find((a) => a.employeeNo === (profile?.employeeNo ?? id));
        const account: Guard = {
          id: profile?.id ?? data.user.id,
          name: profile?.fullName ?? known?.name ?? data.user.email ?? 'Usuario',
          employeeNo: profile?.employeeNo ?? known?.employeeNo ?? id,
          role: profile?.role ?? known?.role ?? 'guardia',
          shift: known?.shift ?? 'Turno',
          initials: known?.initials ?? (profile?.fullName ?? 'US').slice(0, 2).toUpperCase(),
        };
        await AsyncStorage.setItem(SESSION_KEY, account.id).catch(() => undefined);
        setSession(account);
        await refresh();
        return { ok: true, role: account.role };
      }
    }

    // Sin red (o sin usuario en Auth todavía) se valida contra el hash local:
    // la app sigue operando y la cola espera a tener sesión del servidor.
    const account = verifyLocal(id, pass);
    if (!account) return { ok: false, error: 'Credenciales incorrectas' };
    await AsyncStorage.setItem(SESSION_KEY, account.id).catch(() => undefined);
    setSession(account);
    return { ok: true, role: account.role, offline: true };
  }, [refresh]);

  const logout = useCallback(() => {
    AsyncStorage.removeItem(SESSION_KEY).catch(() => undefined);
    supabase()?.auth.signOut().catch(() => undefined);
    clearIdMap().catch(() => undefined);
    setSession(null);
  }, []);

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

  const scanCheckpoint = useCallback((checkpointId: string, data: Partial<ScanResult>) => {
    const prev = stateRef.current;
    const scan: ScanResult = {
      checkpointId,
      scannedAt: new Date().toISOString(),
      method: data.method ?? 'qr',
      gpsOk: data.gpsOk ?? true,
      distanceM: data.distanceM ?? 0,
      photo: data.photo,
      note: data.note,
      checklist: data.checklist ?? {},
      guardId: data.guardId ?? sessionRef.current?.id ?? 'u-guard',
      roundId: prev.round.id,
      offline: !isBackendConfigured,
    };
    const scans = [...prev.round.scans.filter((s) => s.checkpointId !== checkpointId), scan];
    setState({ ...prev, round: { ...prev.round, scans } });

    enqueue('scan', {
      round: roundRef(),
      guard: guardRef(),
      checkpoint_id: checkpointId,
      scanned_at: scan.scannedAt,
      method: scan.method,
      gps_ok: scan.gpsOk,
      distance_m: scan.distanceM,
      photo_url: scan.photo ?? null,
      note: scan.note ?? null,
      checklist: scan.checklist,
    }).catch(() => undefined);
  }, [guardRef, roundRef]);

  const addIncident = useCallback<Ctx['addIncident']>((data) => {
    const now = new Date();
    const incident: Incident = {
      id: `i-${now.getTime()}`,
      folio: `INC-${now.getFullYear()}-${String(140 + Math.floor(Math.random() * 60)).padStart(4, '0')}`,
      category: data.category,
      severity: data.severity,
      description: data.description,
      checkpointId: data.checkpointId,
      photo: data.photo,
      createdAt: now.toISOString(),
      status: 'abierto',
      guardName: sessionRef.current?.name ?? ACCOUNTS[2].name,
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
      author: sessionRef.current?.name ?? ACCOUNTS[2].name,
      createdAt: new Date().toISOString(),
      shift: sessionRef.current?.shift?.split(' ')[0] ?? 'Matutino',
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
    const visit: Visit = {
      id: `v-${Date.now()}`,
      name: data.name,
      company: data.company,
      plate: data.plate,
      badge: `V-${106 + Math.floor(Math.random() * 40)}`,
      host: data.host,
      purpose: data.purpose,
      inAt: new Date().toISOString(),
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
      finishRound,
      startRound,
      sync,
    }),
    [ready, session, state, source, refreshing, pending, online, login, logout, refresh, scanCheckpoint, addIncident, addLog, addVisit, checkoutVisit, toggleKey, finishRound, startRound, sync],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
