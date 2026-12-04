import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Checkpoint, Finding, Guard, Incident, KeyLoan, LogEntry, LogKind, Role, Round, ScanResult, Severity, Visit,
} from './types';
import { CHECKPOINTS, SITE, buildDemoState } from './seed';
import { enqueue, flush, pendingCount, subscribeOutbox } from './queue';
import { isBackendConfigured, supabase } from './supabase';
import { ACCOUNTS, accountById, verifyLocal } from './auth';

const STATE_KEY = 'rondex.state.v2';
const SESSION_KEY = 'rondex.session.v1';

type AppState = {
  round: Round;
  incidents: Incident[];
  findings: Finding[];
  log: LogEntry[];
  visits: Visit[];
  keys: KeyLoan[];
};

type LoginResult = { ok: boolean; role?: Role; error?: string };

type Ctx = {
  ready: boolean;
  session: Guard | null;
  site: typeof SITE;
  state: AppState;
  checkpoints: Checkpoint[];
  pending: number;
  online: boolean;
  login: (identifier: string, secret: string) => Promise<LoginResult>;
  logout: () => void;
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
    round: demo.round,
    incidents: demo.incidents,
    findings: demo.findings,
    log: demo.log,
    visits: demo.visits,
    keys: demo.keys,
  };
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Guard | null>(null);
  const [state, setState] = useState<AppState>(initial);
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const hydrated = useRef(false);

  // Restaurar estado local y sesión (offline-first)
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STATE_KEY);
        if (raw) setState(JSON.parse(raw) as AppState);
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
    })();
    const unsub = subscribeOutbox(setPending);
    return () => {
      unsub();
    };
  }, []);

  // Persistir cada cambio
  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STATE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [state]);

  const login = useCallback(async (identifier: string, secret: string): Promise<LoginResult> => {
    const id = identifier.trim();
    if (!id || !secret.trim()) return { ok: false, error: 'Captura tus credenciales' };

    // Con Supabase configurado, el correo se valida contra Supabase Auth.
    const sb = supabase();
    if (sb && id.includes('@')) {
      const { data, error } = await sb.auth.signInWithPassword({ email: id, password: secret });
      if (error) return { ok: false, error: 'Correo o contraseña incorrectos' };
      const known = ACCOUNTS.find((a) => a.email?.toLowerCase() === id.toLowerCase());
      const account: Guard =
        known ?? {
          id: data.user?.id ?? 'sb-user',
          name: data.user?.email ?? 'Usuario',
          employeeNo: '—',
          role: 'guardia',
          shift: 'Turno',
          initials: (data.user?.email ?? 'US').slice(0, 2).toUpperCase(),
        };
      await AsyncStorage.setItem(SESSION_KEY, account.id).catch(() => undefined);
      setSession(account);
      return { ok: true, role: account.role };
    }

    const account = verifyLocal(id, secret);
    if (!account) return { ok: false, error: 'Credenciales incorrectas' };
    await AsyncStorage.setItem(SESSION_KEY, account.id).catch(() => undefined);
    setSession(account);
    return { ok: true, role: account.role };
  }, []);

  const logout = useCallback(() => {
    AsyncStorage.removeItem(SESSION_KEY).catch(() => undefined);
    setSession(null);
  }, []);

  const scanCheckpoint = useCallback((checkpointId: string, data: Partial<ScanResult>) => {
    setState((prev) => {
      const scan: ScanResult = {
        checkpointId,
        scannedAt: new Date().toISOString(),
        method: data.method ?? 'qr',
        gpsOk: data.gpsOk ?? true,
        distanceM: data.distanceM ?? 0,
        photo: data.photo,
        note: data.note,
        checklist: data.checklist ?? {},
        guardId: data.guardId ?? 'u-guard',
        roundId: prev.round.id,
        offline: !isBackendConfigured,
      };
      const scans = [...prev.round.scans.filter((s) => s.checkpointId !== checkpointId), scan];
      const next: AppState = { ...prev, round: { ...prev.round, scans } };
      enqueue('scan', {
        round_id: scan.roundId,
        checkpoint_id: checkpointId,
        scanned_at: scan.scannedAt,
        method: scan.method,
        gps_ok: scan.gpsOk,
        distance_m: scan.distanceM,
        photo_url: scan.photo ?? null,
        note: scan.note ?? null,
        checklist: scan.checklist,
        guard_id: scan.guardId,
      }).catch(() => undefined);
      return next;
    });
  }, []);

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
      guardName: session?.name ?? ACCOUNTS[2].name,
      synced: false,
    };
    setState((prev) => ({ ...prev, incidents: [incident, ...prev.incidents] }));
    enqueue('incident', {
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
  }, [session]);

  const addLog = useCallback((kind: LogKind, text: string) => {
    const entry: LogEntry = {
      id: `l-${Date.now()}`,
      kind,
      text,
      author: session?.name ?? ACCOUNTS[2].name,
      createdAt: new Date().toISOString(),
      shift: session?.shift?.split(' ')[0] ?? 'Matutino',
      synced: false,
    };
    setState((prev) => ({ ...prev, log: [entry, ...prev.log] }));
    enqueue('log', {
      kind: entry.kind,
      text: entry.text,
      author: entry.author,
      created_at: entry.createdAt,
      shift: entry.shift,
    }).catch(() => undefined);
  }, [session]);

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
    setState((prev) => ({ ...prev, visits: [visit, ...prev.visits] }));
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
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      session,
      site: SITE,
      state,
      checkpoints: CHECKPOINTS,
      pending,
      online,
      login,
      logout,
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
    [ready, session, state, pending, online, login, logout, scanCheckpoint, addIncident, addLog, addVisit, checkoutVisit, toggleKey, finishRound, startRound, sync],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
