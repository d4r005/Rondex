export type Role = 'guardia' | 'supervisor' | 'admin';

/** Sitio (planta) tal como vive en `sites`. */
export type Site = {
  id: string;
  code: string;
  name: string;
  timezone: string;
  address?: string;
};

/** Referencia local a la ronda en curso, para mapearla a su uuid al enviar. */
export type RoundRef = {
  localId: string;
  index: number;
  windowStart: string;
  windowEnd: string;
};

/** Referencia local al guardia, para mapearlo a su uuid al enviar. */
export type GuardRef = {
  localId: string;
  employeeNo?: string;
};

export type Guard = {
  id: string;
  name: string;
  employeeNo: string;
  role: Role;
  shift: string;
  initials: string;
  email?: string;
};

/**
 * Persona del personal tal como vive en `profiles`.
 * Es la única fuente de usuarios: no hay lista de cuentas en el cliente.
 */
export type Staff = {
  id: string;
  fullName: string;
  employeeNo: string;
  role: Role;
  active: boolean;
  email?: string;
};

export type CheckMethod = 'qr' | 'nfc' | 'gps';

export type ChecklistItem = { id: string; label: string; critical?: boolean };

export type Checkpoint = {
  id: string;
  code: string;
  name: string;
  zone: string;
  method: CheckMethod;
  risk: 1 | 2 | 3;
  requiresPhoto: boolean;
  checklist: ChecklistItem[];
  x: number; // posición en el plano del sitio (0-100)
  y: number;
  /** Coordenadas reales del punto en la planta (null si no se han capturado). */
  lat?: number;
  lng?: number;
  radiusM?: number;
};

export type ScanResult = {
  checkpointId: string;
  scannedAt: string;
  /** Sello de hora del servidor (`scans.server_time`); null si aún no sube. */
  serverTime?: string;
  method: CheckMethod;
  /** true solo si se pudo comprobar que el guardia estaba dentro del radio. */
  gpsOk: boolean;
  /** Distancia real al punto; undefined cuando no hay GPS o coordenadas. */
  distanceM?: number;
  photo?: string;
  note?: string;
  checklist: Record<string, boolean>;
  guardId: string;
  roundId: string;
  offline?: boolean;
};

export type Round = {
  id: string;
  name: string;
  index: number;
  total: number;
  windowStart: string;
  windowEnd: string;
  status: 'pendiente' | 'en_curso' | 'completada' | 'vencida';
  checkpointIds: string[];
  scans: ScanResult[];
};

/** Ronda del día tal como está en Supabase (para el panel del supervisor). */
export type DayRound = {
  id: string;
  guardId: string | null;
  guardName?: string;
  index: number;
  status: Round['status'];
  windowStart: string;
  windowEnd: string;
};

export type Severity = 'baja' | 'media' | 'alta' | 'critica';

export type Incident = {
  id: string;
  folio: string;
  category: string;
  severity: Severity;
  description: string;
  checkpointId?: string;
  photo?: string;
  createdAt: string;
  status: 'abierto' | 'en_proceso' | 'cerrado';
  guardName: string;
  assignedTo?: string;
  synced: boolean;
};

export type Finding = {
  id: string;
  area: string;
  description: string;
  responsible: string;
  dueAt: string;
  status: 'abierto' | 'cerrado';
  photo?: string;
};

export type LogKind = 'novedad' | 'consigna' | 'entrega';

export type LogEntry = {
  id: string;
  kind: LogKind;
  text: string;
  author: string;
  createdAt: string;
  shift: string;
  synced: boolean;
};

export type Visit = {
  id: string;
  name: string;
  company: string;
  plate?: string;
  badge: string;
  host: string;
  purpose: string;
  inAt: string;
  outAt?: string;
  photo?: string;
};

export type KeyLoan = {
  id: string;
  keyName: string;
  holder: string;
  outAt: string;
  inAt?: string;
};

export type SosEvent = {
  id: string;
  guardName: string;
  createdAt: string;
  resolvedAt?: string;
  location: string;
};

export type OutboxItem = {
  id: string;
  kind: 'scan' | 'incident' | 'log' | 'visit' | 'sos';
  payload: unknown;
  createdAt: string;
  attempts: number;
};
