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
  pin?: string;
  shift: string;
  initials: string;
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
};

export type ScanResult = {
  checkpointId: string;
  scannedAt: string;
  method: CheckMethod;
  gpsOk: boolean;
  distanceM: number;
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
