import { Checkpoint, Finding, Incident, ScanResult } from './types';
import { fullDate, pct, time } from './format';

/**
 * Reporte de turno con el formato de inspección de instalaciones
 * (NAF-GL-EHS-031): matriz de puntos por hora de recorrido, con buen/mal
 * estado y observaciones, más incidentes, hallazgos y evidencia.
 *
 * Todo sale de lo capturado: si un punto no se verificó, la celda queda vacía
 * y cuenta como pendiente. No se rellena nada.
 */

const esc = (value: string) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export type ReportRound = { id: string; windowStart: string; windowEnd: string };

export type ReportInput = {
  site: { name: string; code: string };
  guard?: { name: string; employeeNo: string } | null;
  routeName: string;
  /** Rondas del día, en orden. Si viene vacío se usa la ronda actual. */
  rounds: ReportRound[];
  currentRound: ReportRound;
  checkpoints: Checkpoint[];
  scans: ScanResult[];
  incidents: Incident[];
  findings: Finding[];
  now?: Date;
};

const isUuid = (value?: string) =>
  Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));

const label = (iso: string) => time(iso);

/**
 * Encabezado del recorrido. El formato marca el último recorrido del día como
 * 24:00, así que una ronda que arranca a medianoche se rotula 24:00 y no 00:00.
 */
const roundLabel = (iso: string, index: number) => {
  const hhmm = time(iso);
  return hhmm === '00:00' && index > 0 ? '24:00' : hhmm;
};

/** Escaneos de una ronda; los que aún no suben (id local) cuentan en la ronda actual. */
function scansOf(round: ReportRound, current: ReportRound, scans: ScanResult[]) {
  const isCurrent = round.id === current.id || (round.windowStart === current.windowStart && round.windowEnd === current.windowEnd);
  return scans.filter((s) => s.roundId === round.id || (isCurrent && !isUuid(s.roundId)));
}

/** Buen estado / mal estado según lo que marcó el guardia en el checklist. */
function stateOf(scan?: ScanResult): 'ok' | 'bad' | 'none' {
  if (!scan) return 'none';
  const values = Object.values(scan.checklist ?? {});
  if (values.some((v) => v === false)) return 'bad';
  return 'ok';
}

/**
 * Los recorridos del formato, no solo los que ya existen como ronda: la matriz
 * siempre trae las mismas columnas cada 4 h (04:00, 08:00, 12:00, 16:00, 20:00 y
 * 24:00). Si un recorrido no se hizo, su columna queda vacía en vez de faltar.
 */
function formSlots(current: ReportRound, rounds: ReportRound[]): ReportRound[] {
  const start = new Date(current.windowStart);
  const end = new Date(current.windowEnd);
  const lenMs = Math.max(60_000, end.getTime() - start.getTime());
  const perDay = Math.max(1, Math.round((24 * 3600_000) / lenMs));

  // El día del formato arranca a las 04:00; antes de esa hora seguimos en la
  // hoja anterior, cuyo último recorrido es el de 24:00.
  const anchor = new Date(start);
  anchor.setHours(4, 0, 0, 0);
  if (start.getTime() < anchor.getTime()) anchor.setDate(anchor.getDate() - 1);

  const minute = (iso: string) => Math.floor(new Date(iso).getTime() / 60_000);
  const byStart = new Map(rounds.map((r) => [minute(r.windowStart), r]));

  return Array.from({ length: perDay }, (_, i) => {
    const from = new Date(anchor.getTime() + i * lenMs);
    const real = byStart.get(minute(from.toISOString()));
    return {
      id: real?.id ?? `slot-${i + 1}`,
      windowStart: from.toISOString(),
      windowEnd: new Date(from.getTime() + lenMs).toISOString(),
    };
  });
}

export function buildShiftReportHtml(input: ReportInput): string {
  const now = input.now ?? new Date();
  // Columnas fijas del formato: cada 4 h, aunque alguna ronda no se haya hecho.
  const rounds = formSlots(input.currentRound, input.rounds);

  const verified = new Set(input.scans.map((s) => s.checkpointId));
  const done = input.checkpoints.filter((c) => verified.has(c.id)).length;
  const total = input.checkpoints.length;

  // Filas agrupadas por zona, en el orden de la ruta.
  const zones: { zone: string; points: Checkpoint[] }[] = [];
  for (const cp of input.checkpoints) {
    const zone = cp.zone?.trim() || 'General';
    const bucket = zones.find((z) => z.zone === zone);
    if (bucket) bucket.points.push(cp);
    else zones.push({ zone, points: [cp] });
  }

  const matrixRows = zones
    .map(({ zone, points }) =>
      points
        .map((cp, i) => {
          // Dos columnas por recorrido, como el formato: Buen estado y Mal estado.
          const cells = rounds
            .map((round) => {
              const scan = scansOf(round, input.currentRound, input.scans).find((s) => s.checkpointId === cp.id);
              const state = stateOf(scan);
              return `<td class="c ok">${state === 'ok' ? '✓' : ''}</td><td class="c bad">${state === 'bad' ? '✗' : ''}</td>`;
            })
            .join('');

          const notes = input.scans
            .filter((s) => s.checkpointId === cp.id && s.note?.trim())
            .map((s) => `${label(s.serverTime ?? s.scannedAt)} ${s.note!.trim()}`);
          const notesText = notes.length ? esc(notes.join(' · ')) : '';

          const zoneCell =
            i === 0
              ? `<td class="zone" rowspan="${points.length}">${esc(zone)}</td>`
              : '';

          return `<tr>${zoneCell}<td class="pt"><b>${esc(cp.code)}</b> ${esc(cp.name)}</td>${cells}<td class="obs">${notesText}</td></tr>`;
        })
        .join(''),
    )
    .join('');

  const headTimes = rounds.map((r, i) => `<th class="c time">${esc(roundLabel(r.windowStart, i))}</th>`).join('');

  const incidentRows = input.incidents.length
    ? input.incidents
      .map(
        (i) =>
          `<tr><td>${esc(i.folio)}</td><td>${esc(i.category)}</td><td>${esc(i.severity)}</td><td>${esc(
            time(i.createdAt),
          )}</td><td>${esc(i.guardName)}</td><td>${esc(i.status.replace('_', ' '))}</td><td>${esc(i.description)}</td></tr>`,
      )
      .join('')
    : '<tr><td colspan="7" class="c muted">Sin incidentes registrados en el turno.</td></tr>';

  const findingRows = input.findings.length
    ? input.findings
      .map(
        (f) =>
          `<tr><td>${esc(f.area)}</td><td>${esc(f.description)}</td><td>${esc(f.responsible)}</td><td>${esc(
            f.dueAt || '—',
          )}</td><td>${esc(f.status)}</td></tr>`,
      )
      .join('')
    : '<tr><td colspan="5" class="c muted">Sin hallazgos abiertos.</td></tr>';

  const photos = input.scans
    .filter((s) => s.photo && s.photo !== 'demo' && /^https?:|^data:/.test(s.photo))
    .map((s) => {
      const cp = input.checkpoints.find((c) => c.id === s.checkpointId);
      return `<figure><img src="${esc(s.photo!)}" onerror="this.parentNode.style.display='none'" />
        <figcaption>${esc(cp ? `${cp.code} ${cp.name}` : '')} · ${esc(time(s.serverTime ?? s.scannedAt))}</figcaption></figure>`;
    })
    .join('');

  const windowText = `${time(input.currentRound.windowStart)} – ${time(input.currentRound.windowEnd)}`;

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8" />
<title>${esc(input.site.code)} · Inspección ${esc(fullDate(now.toISOString()))}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, "PingFang SC", "Microsoft YaHei", sans-serif; color:#101828; margin:0; padding:0; font-size:10px; }
  .top { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #101828; padding-bottom:8px; }
  .doc { font-size:9px; letter-spacing:1.5px; color:#475467; font-weight:700; }
  h1 { font-size:15px; margin:3px 0 0; }
  .site { text-align:right; font-size:10px; color:#475467; }
  .site b { display:block; font-size:12px; color:#101828; }
  .fields { display:flex; gap:14px; margin:10px 0 8px; flex-wrap:wrap; }
  .field { font-size:9px; color:#475467; }
  .field span { display:block; color:#101828; font-size:11px; font-weight:700; border-bottom:1px solid #D0D5DD; padding-bottom:2px; min-width:110px; }
  table { width:100%; border-collapse:collapse; }
  th, td { border:1px solid #D0D5DD; padding:4px 5px; vertical-align:middle; }
  th { background:#F2F4F7; font-size:8.5px; text-transform:uppercase; letter-spacing:0.4px; color:#344054; }
  .c { text-align:center; }
  .time { width:34px; }
  .zone { font-weight:700; background:#FAFAFA; width:104px; font-size:9px; }
  .pt { font-size:9px; }
  .obs { font-size:8.5px; color:#475467; width:150px; }
  .ok { color:#067647; font-weight:800; font-size:12px; }
  .bad { color:#B42318; font-weight:800; font-size:12px; }
  .muted { color:#667085; font-size:9px; }
  h2 { font-size:9.5px; letter-spacing:1.2px; color:#344054; margin:14px 0 4px; text-transform:uppercase; }
  .legend { font-size:8.5px; color:#667085; margin-top:4px; }
  .signs { display:flex; gap:26px; margin-top:20px; }
  .sign { flex:1; font-size:8.5px; color:#475467; }
  .sign .line { border-bottom:1px solid #101828; height:30px; margin-bottom:3px; }
  .foot { margin-top:12px; font-size:8px; color:#98A2B3; display:flex; justify-content:space-between; }
  .fotos { display:flex; flex-wrap:wrap; gap:8px; }
  figure { margin:0; width:23%; }
  figure img { width:100%; border:1px solid #D0D5DD; }
  figcaption { font-size:7.5px; color:#667085; margin-top:2px; }
</style></head>
<body>
  <div class="top">
    <div>
      <div class="doc">NAF-GL-EHS-031 · FORMATO DE INSPECCIÓN DE INSTALACIONES / 设施检查表</div>
      <h1>Reporte de recorrido de vigilancia</h1>
    </div>
    <div class="site"><b>${esc(input.site.name)}</b>${esc(input.site.code)} · ${esc(input.routeName)}</div>
  </div>

  <div class="fields">
    <div class="field">Fecha/日期<span>${esc(fullDate(now.toISOString()))}</span></div>
    <div class="field">Horario/时间<span>${esc(windowText)}</span></div>
    <div class="field">Nombre de vigilante/安保人员姓名<span>${esc(input.guard?.name ?? '—')}</span></div>
    <div class="field">No. empleado/工号<span>${esc(input.guard?.employeeNo ?? '—')}</span></div>
    <div class="field">Cumplimiento/完成率<span>${pct(done, total)}% · ${done}/${total}</span></div>
  </div>

  <table>
    <thead>
      <tr>
        <th rowspan="2">Área de inspección<br>巡检区域</th>
        <th rowspan="2">Descripción<br>描述</th>
        <th colspan="${rounds.length}">Buen estado / 良好</th>
        <th colspan="${rounds.length}">Mal estado / 异常</th>
        <th rowspan="2">Observaciones<br>备注</th>
      </tr>
      <tr>${headTimes}${headTimes}</tr>
    </thead>
    <tbody>
      ${matrixRows || `<tr><td colspan="${rounds.length * 2 + 3}" class="c muted">Sin puntos en la ruta.</td></tr>`}
    </tbody>
  </table>
  <div class="legend">
    ✓ Buen estado / 良好 &nbsp;·&nbsp; ✗ Mal estado (el criterio del punto no se cumplió) / 异常 &nbsp;·&nbsp;
    sin marca = punto no verificado en ese recorrido.
  </div>

  <h2>Incidentes del turno / 事件</h2>
  <table>
    <thead><tr><th>Folio</th><th>Tipo</th><th>Severidad</th><th>Hora</th><th>Reporta</th><th>Estado</th><th>Descripción</th></tr></thead>
    <tbody>${incidentRows}</tbody>
  </table>

  <h2>Hallazgos abiertos / 待处理问题</h2>
  <table>
    <thead><tr><th>Área</th><th>Hallazgo</th><th>Responsable</th><th>Compromiso</th><th>Estado</th></tr></thead>
    <tbody>${findingRows}</tbody>
  </table>

  ${photos ? `<h2>Evidencia fotográfica / 照片证据</h2><div class="fotos">${photos}</div>` : ''}

  <div class="signs">
    <div class="sign">
      <div class="line"></div>
      Firma de Vigilancia / 安保人员签字<br>${esc(input.guard?.name ?? '')}
    </div>
    <div class="sign">
      <div class="line"></div>
      Nombre y Firma de Coordinador de EHS / EHS协调员姓名及签字
    </div>
  </div>

  <div class="foot">
    <span>Generado por Rondex · ${esc(now.toLocaleString('es-MX'))}</span>
    <span>${done} de ${total} puntos verificados · ${input.incidents.length} incidentes · ${input.findings.length} hallazgos</span>
  </div>
</body></html>`;
}
