import { Checkpoint, Site } from './types';

/**
 * Catálogo local de respaldo: se usa sin red o mientras llega el de Supabase.
 *
 * Son exactamente los 15 puntos del formato de inspección de instalaciones
 * NAF-GL-EHS-031, en el orden y con las áreas del documento:
 * Perímetro (6), Oficinas Generales (2), Laboratorio (2), Comedor (3) y
 * Planta (2). Es el mismo catálogo que siembra `supabase/schema.sql`.
 *
 * No hay datos de operación de ejemplo: los paneles, la bitácora, la caseta y
 * el reporte se llenan únicamente con lo que está en la base o con lo que
 * captura el guardia en este dispositivo.
 */
export const SITE: Site = {
  id: 'site-planta-naf',
  name: 'Planta NAF',
  code: 'PL-01',
  timezone: 'America/Mexico_City',
  address: 'Parque Industrial · Nave 1',
};

/**
 * Cada punto tiene un solo criterio de inspección: si se cumple, la celda del
 * reporte queda en Buen estado; si no, en Mal estado. Los críticos son los que
 * afectan seguridad de las personas o integridad del perímetro.
 */
export const CHECKPOINTS: Checkpoint[] = [
  {
    id: 'cp-01', code: 'CP-01', name: 'Bardas / Malla ciclónica 围墙 / 铁丝网', zone: 'Perímetro / 周界', method: 'gps', risk: 3, requiresPhoto: false,
    x: 62, y: 10,
    checklist: [
      { id: 'c1', label: 'Sin cortes, huecos ni daños en la malla', critical: true },
    ],
  },
  {
    id: 'cp-02', code: 'CP-02', name: 'Iluminación Exterior 外部照明', zone: 'Perímetro / 周界', method: 'gps', risk: 2, requiresPhoto: false,
    x: 12, y: 14,
    checklist: [
      { id: 'c1', label: 'Luminarias encendidas y sin daño' },
    ],
  },
  {
    id: 'cp-03', code: 'CP-03', name: 'Cuarto de Bomba 水泵房', zone: 'Perímetro / 周界', method: 'nfc', risk: 3, requiresPhoto: true,
    x: 80, y: 30,
    checklist: [
      { id: 'c1', label: 'Bomba sin fugas, ruidos ni alarmas', critical: true },
    ],
  },
  {
    id: 'cp-04', code: 'CP-04', name: 'Andenes, gatas y calzas 卸货平台、千斤顶与轮挡', zone: 'Perímetro / 周界', method: 'qr', risk: 2, requiresPhoto: false,
    x: 50, y: 90,
    checklist: [
      { id: 'c1', label: 'Andenes, gatas y calzas en su sitio y sin daño' },
    ],
  },
  {
    id: 'cp-05', code: 'CP-05', name: 'Cámaras de CCTV Exterior 室外监控摄像头', zone: 'Perímetro / 周界', method: 'gps', risk: 3, requiresPhoto: false,
    x: 30, y: 12,
    checklist: [
      { id: 'c1', label: 'Cámaras grabando, enfocadas y sin obstrucción', critical: true },
    ],
  },
  {
    id: 'cp-06', code: 'CP-06', name: 'Puertas de emergencia 应急门', zone: 'Perímetro / 周界', method: 'qr', risk: 3, requiresPhoto: true,
    x: 88, y: 70,
    checklist: [
      { id: 'c1', label: 'Cerradas, con herraje completo y sin obstrucción', critical: true },
    ],
  },
  {
    id: 'cp-07', code: 'CP-07', name: 'Eq. Cómputo 电脑设备', zone: 'Oficinas Generales / 综合办公室', method: 'qr', risk: 1, requiresPhoto: false,
    x: 20, y: 40,
    checklist: [
      { id: 'c1', label: 'Equipos completos, encendidos y sin daño' },
    ],
  },
  {
    id: 'cp-08', code: 'CP-08', name: 'Mobiliario 办公家具', zone: 'Oficinas Generales / 综合办公室', method: 'qr', risk: 1, requiresPhoto: false,
    x: 26, y: 46,
    checklist: [
      { id: 'c1', label: 'Mobiliario completo, limpio y sin daño' },
    ],
  },
  {
    id: 'cp-09', code: 'CP-09', name: 'Eq. Cómputo 电脑设备', zone: 'Laboratorio / 实验室', method: 'qr', risk: 2, requiresPhoto: false,
    x: 46, y: 34,
    checklist: [
      { id: 'c1', label: 'Equipos completos, encendidos y sin daño' },
    ],
  },
  {
    id: 'cp-10', code: 'CP-10', name: 'Mobiliario 办公家具', zone: 'Laboratorio / 实验室', method: 'qr', risk: 1, requiresPhoto: false,
    x: 52, y: 40,
    checklist: [
      { id: 'c1', label: 'Mobiliario completo, limpio y sin daño' },
    ],
  },
  {
    id: 'cp-11', code: 'CP-11', name: 'Mesas 餐桌', zone: 'Comedor / 餐厅', method: 'qr', risk: 1, requiresPhoto: false,
    x: 70, y: 62,
    checklist: [
      { id: 'c1', label: 'Mesas limpias, fijas y sin daño' },
    ],
  },
  {
    id: 'cp-12', code: 'CP-12', name: 'Refrigeradores 冰箱', zone: 'Comedor / 餐厅', method: 'qr', risk: 1, requiresPhoto: false,
    x: 76, y: 68,
    checklist: [
      { id: 'c1', label: 'Encendidos, limpios y sin fuga' },
    ],
  },
  {
    id: 'cp-13', code: 'CP-13', name: 'Sillas 餐椅', zone: 'Comedor / 餐厅', method: 'qr', risk: 1, requiresPhoto: false,
    x: 66, y: 68,
    checklist: [
      { id: 'c1', label: 'Sillas completas y sin daño' },
    ],
  },
  {
    id: 'cp-14', code: 'CP-14', name: 'Salidas de Emergencia Cerradas 应急出口保持关闭', zone: 'Planta / 车间工厂', method: 'qr', risk: 3, requiresPhoto: true,
    x: 40, y: 60,
    checklist: [
      { id: 'c1', label: 'Cerradas y con ruta de evacuación libre', critical: true },
    ],
  },
  {
    id: 'cp-15', code: 'CP-15', name: 'Cortinas 卷帘门', zone: 'Planta / 车间工厂', method: 'qr', risk: 2, requiresPhoto: false,
    x: 56, y: 74,
    checklist: [
      { id: 'c1', label: 'Cortinas completas, cerradas y operando' },
    ],
  },
];
