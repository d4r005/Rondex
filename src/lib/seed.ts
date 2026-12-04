import { Checkpoint, Guard, Incident, KeyLoan, LogEntry, Round, Site, Visit, Finding } from './types';

/** Catálogo local de respaldo: se usa sin red o mientras llega el de Supabase. */
export const SITE: Site = {
  id: 'site-planta-naf',
  name: 'Planta NAF',
  code: 'PL-01',
  timezone: 'America/Mexico_City',
  address: 'Parque Industrial · Nave 1',
};

export const GUARDS: Guard[] = [
  {
    id: 'g-1187',
    name: 'Miguel Ángel Ruiz',
    employeeNo: '1187',
    role: 'guardia',
    shift: 'Matutino 06:00 – 14:00',
    initials: 'MR',
  },
  {
    id: 'g-0921',
    name: 'Laura Ontiveros',
    employeeNo: '0921',
    role: 'supervisor',
    shift: 'Administrativo',
    initials: 'LO',
  },
];

export const CHECKPOINTS: Checkpoint[] = [
  {
    id: 'cp-01', code: 'CP-01', name: 'Caseta de acceso vehicular', zone: 'Acceso', method: 'qr', risk: 2, requiresPhoto: false,
    x: 12, y: 82,
    checklist: [
      { id: 'c1', label: 'Portón cerrado con candado', critical: true },
      { id: 'c2', label: 'Pluma y barrera operando' },
      { id: 'c3', label: 'Bitácora de caseta al día' },
    ],
  },
  {
    id: 'cp-02', code: 'CP-02', name: 'Acceso peatonal y torniquete', zone: 'Acceso', method: 'qr', risk: 1, requiresPhoto: false,
    x: 20, y: 70,
    checklist: [
      { id: 'c1', label: 'Torniquete sin obstrucciones' },
      { id: 'c2', label: 'Lector de gafete encendido' },
    ],
  },
  {
    id: 'cp-03', code: 'CP-03', name: 'Andén de carga 1', zone: 'Andenes', method: 'nfc', risk: 2, requiresPhoto: true,
    x: 38, y: 88,
    checklist: [
      { id: 'c1', label: 'Puertas de andén cerradas', critical: true },
      { id: 'c2', label: 'Niveladores sin daño' },
      { id: 'c3', label: 'Sin tarimas obstruyendo ruta de evacuación' },
    ],
  },
  {
    id: 'cp-04', code: 'CP-04', name: 'Andén de carga 2', zone: 'Andenes', method: 'nfc', risk: 2, requiresPhoto: false,
    x: 58, y: 88,
    checklist: [
      { id: 'c1', label: 'Puertas de andén cerradas', critical: true },
      { id: 'c2', label: 'Sellos de contenedor intactos' },
    ],
  },
  {
    id: 'cp-05', code: 'CP-05', name: 'Patio de maniobras', zone: 'Patio', method: 'gps', risk: 1, requiresPhoto: false,
    x: 47, y: 74,
    checklist: [
      { id: 'c1', label: 'Iluminación perimetral encendida' },
      { id: 'c2', label: 'Sin vehículos en zona de maniobra' },
    ],
  },
  {
    id: 'cp-06', code: 'CP-06', name: 'Almacén de producto terminado', zone: 'Almacén', method: 'qr', risk: 3, requiresPhoto: true,
    x: 40, y: 52,
    checklist: [
      { id: 'c1', label: 'Puerta principal asegurada', critical: true },
      { id: 'c2', label: 'Sin accesos forzados en cortinas' },
      { id: 'c3', label: 'Extintores en su sitio' },
    ],
  },
  {
    id: 'cp-07', code: 'CP-07', name: 'Cuarto de máquinas', zone: 'Servicios', method: 'nfc', risk: 2, requiresPhoto: false,
    x: 66, y: 52,
    checklist: [
      { id: 'c1', label: 'Sin ruidos anormales en bomba' },
      { id: 'c2', label: 'Puerta con candado', critical: true },
      { id: 'c3', label: 'Sin fugas de agua' },
    ],
  },
  {
    id: 'cp-08', code: 'CP-08', name: 'Subestación eléctrica', zone: 'Servicios', method: 'nfc', risk: 3, requiresPhoto: true,
    x: 78, y: 40,
    checklist: [
      { id: 'c1', label: 'Puerta con candado y precinto', critical: true },
      { id: 'c2', label: 'Sin olor a quemado ni zumbido' },
      { id: 'c3', label: 'Extintor tipo CO₂ vigente', critical: true },
      { id: 'c4', label: 'Sin humedad en muros' },
    ],
  },
  {
    id: 'cp-09', code: 'CP-09', name: 'Tanque de gas LP', zone: 'Servicios', method: 'qr', risk: 3, requiresPhoto: true,
    x: 84, y: 62,
    checklist: [
      { id: 'c1', label: 'Área despejada 3 m a la redonda', critical: true },
      { id: 'c2', label: 'Válvula sin fuga ni olor' },
      { id: 'c3', label: 'Señalización visible' },
    ],
  },
  {
    id: 'cp-10', code: 'CP-10', name: 'Azotea y tinacos', zone: 'Estructura', method: 'gps', risk: 2, requiresPhoto: false,
    x: 30, y: 30,
    checklist: [
      { id: 'c1', label: 'Puerta de azotea cerrada' },
      { id: 'c2', label: 'Tinacos con tapa' },
      { id: 'c3', label: 'Drenajes sin basura' },
    ],
  },
  {
    id: 'cp-11', code: 'CP-11', name: 'Estacionamiento de personal', zone: 'Exterior', method: 'gps', risk: 1, requiresPhoto: false,
    x: 18, y: 44,
    checklist: [
      { id: 'c1', label: 'Iluminación funcionando' },
      { id: 'c2', label: 'Sin vehículos sospechosos' },
    ],
  },
  {
    id: 'cp-12', code: 'CP-12', name: 'Perímetro muro norte', zone: 'Perímetro', method: 'qr', risk: 2, requiresPhoto: false,
    x: 62, y: 18,
    checklist: [
      { id: 'c1', label: 'Malla sin cortes', critical: true },
      { id: 'c2', label: 'Sin objetos abandonados junto al muro' },
    ],
  },
];

const iso = (d: Date) => d.toISOString();
const minsAgo = (m: number) => iso(new Date(Date.now() - m * 60 * 1000));

export function buildDemoState(): {
  round: Round;
  incidents: Incident[];
  findings: Finding[];
  log: LogEntry[];
  visits: Visit[];
  keys: KeyLoan[];
} {
  const guard = GUARDS[0];
  const done = ['cp-01', 'cp-02', 'cp-03', 'cp-04', 'cp-05', 'cp-06', 'cp-07', 'cp-08'];

  const scans = done.map((id, i) => ({
    checkpointId: id,
    scannedAt: minsAgo(46 - i * 5),
    method: (CHECKPOINTS.find((c) => c.id === id)!.method),
    gpsOk: true,
    distanceM: 6 + i,
    checklist: CHECKPOINTS.find((c) => c.id === id)!.checklist.reduce((acc, it) => ({ ...acc, [it.id]: true }), {} as Record<string, boolean>),
    guardId: guard.id,
    roundId: 'r-03',
    note: id === 'cp-08' ? 'Precinto nuevo colocado, se reporta a mantenimiento.' : undefined,
    photo: id === 'cp-03' || id === 'cp-08' ? 'demo' : undefined,
  }));

  const round: Round = {
    id: 'r-03',
    name: 'Ronda 3 · Matutina',
    index: 3,
    total: 6,
    windowStart: minsAgo(55),
    windowEnd: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    status: 'en_curso',
    checkpointIds: CHECKPOINTS.map((c) => c.id),
    scans,
  };

  const incidents: Incident[] = [
    {
      id: 'i-01', folio: 'INC-2026-0142', category: 'Acceso no autorizado', severity: 'alta',
      description: 'Persona sin gafete en patio de maniobras, dijo venir por recolección de scrap. Se le pidió retirarse y se avisó a vigilancia.',
      checkpointId: 'cp-05', photo: 'demo', createdAt: minsAgo(120), status: 'en_proceso',
      guardName: 'Miguel Ángel Ruiz', assignedTo: 'Seguridad patrimonial', synced: true,
    },
    {
      id: 'i-02', folio: 'INC-2026-0141', category: 'Falla de infraestructura', severity: 'media',
      description: 'Luminaria del andén 2 fundida, deja zona en penumbra.',
      checkpointId: 'cp-04', createdAt: minsAgo(300), status: 'abierto',
      guardName: 'Miguel Ángel Ruiz', assignedTo: 'Mantenimiento', synced: true,
    },
    {
      id: 'i-03', folio: 'INC-2026-0140', category: 'Puerta o portón abierto', severity: 'baja',
      description: 'Portón de muro norte sin candado al iniciar turno. Se colocó candado de repuesto.',
      checkpointId: 'cp-12', createdAt: minsAgo(420), status: 'cerrado',
      guardName: 'Laura Ontiveros', synced: true,
    },
  ];

  const findings: Finding[] = [
    { id: 'f-01', area: 'Andenes', description: 'Luminaria 14 fundida', responsible: 'Mantenimiento', dueAt: new Date(Date.now() + 86400000).toISOString(), status: 'abierto' },
    { id: 'f-02', area: 'Servicios', description: 'Extintor CO₂ de subestación vence en 21 días', responsible: 'Seguridad e higiene', dueAt: new Date(Date.now() + 3 * 86400000).toISOString(), status: 'abierto' },
    { id: 'f-03', area: 'Perímetro', description: 'Malla con corte de 40 cm en muro norte', responsible: 'Mantenimiento', dueAt: new Date(Date.now() + 2 * 86400000).toISOString(), status: 'abierto' },
  ];

  const log: LogEntry[] = [
    { id: 'l-01', kind: 'novedad', text: 'Camión de scrap se retiró sin gafete, se negó acceso y se reportó a seguridad patrimonial.', author: 'Miguel Ángel Ruiz', createdAt: minsAgo(118), shift: 'Matutino', synced: true },
    { id: 'l-02', kind: 'consigna', text: 'Recibí turno con portón norte sin candado. Coloqué candado de repuesto y dejé llave en caseta.', author: 'Miguel Ángel Ruiz', createdAt: minsAgo(430), shift: 'Matutino', synced: true },
    { id: 'l-03', kind: 'entrega', text: 'Turno nocturno entregó sin incidentes mayores. Rondas 1 a 6 completas, 98% de cumplimiento.', author: 'Ramiro Castañeda', createdAt: minsAgo(480), shift: 'Nocturno', synced: true },
  ];

  const visits: Visit[] = [
    { id: 'v-01', name: 'Jorge Salinas', company: 'Refacciones del Norte', plate: 'NL-4821-B', badge: 'V-104', host: 'Almacén', purpose: 'Entrega de refacciones', inAt: minsAgo(70), photo: 'demo' },
    { id: 'v-02', name: 'Diana Treviño', company: 'Auditoría externa', plate: 'NL-9930-C', badge: 'V-105', host: 'Calidad', purpose: 'Auditoría ISO', inAt: minsAgo(150) },
    { id: 'v-03', name: 'Ramiro Castañeda', company: 'NAF', plate: 'NAF-118', badge: 'G-2201', host: 'Vigilancia', purpose: 'Cambio de turno', inAt: minsAgo(480), outAt: minsAgo(10) },
  ];

  const keys: KeyLoan[] = [
    { id: 'k-01', keyName: 'Almacén PT · puerta 3', holder: 'Miguel Ángel Ruiz', outAt: minsAgo(40) },
    { id: 'k-02', keyName: 'Subestación', holder: 'Mantenimiento · Iván P.', outAt: minsAgo(210) },
  ];

  return { round, incidents, findings, log, visits, keys };
}
