import { Checkpoint, Site } from './types';

/**
 * Catálogo local de respaldo: se usa sin red o mientras llega el de Supabase.
 *
 * Solo contiene el catálogo de la planta (los mismos 12 puntos que siembra
 * `supabase/schema.sql`). No hay datos de operación de ejemplo: los paneles,
 * la bitácora, la caseta y el reporte se llenan únicamente con lo que está en
 * la base o con lo que captura el guardia en este dispositivo.
 */
export const SITE: Site = {
  id: 'site-planta-naf',
  name: 'Planta NAF',
  code: 'PL-01',
  timezone: 'America/Mexico_City',
  address: 'Parque Industrial · Nave 1',
};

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
