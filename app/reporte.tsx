import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Btn, Card, Chip, Divider, Empty, Header, Ring, Screen, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { fullDate, pct, time } from '../src/lib/format';
import { dayBounds } from '../src/lib/remote';
import { C, S, T } from '../src/theme';

const esc = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Reporte de turno.
 *
 * El PDF se arma en el dispositivo con los datos reales de la ronda: puntos
 * verificados, hora del servidor de cada escaneo, distancia al punto cuando
 * hay GPS y las fotos que ya estén en Storage. Si un punto no tiene evidencia
 * se imprime como pendiente; no se rellena nada de ejemplo.
 */
export default function Reporte() {
  const { state, checkpoints, session, site } = useApp();
  const [busy, setBusy] = useState(false);
  const round = state.round;
  const done = round.scans.length;
  const total = round.checkpointIds.length;
  const openFindings = state.findings.filter((f) => f.status === 'abierto');

  const { from, to } = dayBounds();
  const shiftIncidents = state.incidents.filter((i) => i.createdAt >= from && i.createdAt < to);
  const openIncidents = shiftIncidents.filter((i) => i.status !== 'cerrado');
  const withPhoto = round.scans.filter((s) => s.photo && s.photo !== 'demo');

  const html = () => {
    const pointRows = checkpoints
      .map((cp) => {
        const s = round.scans.find((x) => x.checkpointId === cp.id);
        const hora = s ? time(s.serverTime ?? s.scannedAt) : '—';
        const gps = s
          ? typeof s.distanceM === 'number'
            ? `${s.distanceM} m${s.gpsOk ? '' : ' · fuera de radio'}`
            : 'sin GPS'
          : '—';
        return `<tr><td>${esc(cp.code)} ${esc(cp.name)}</td><td>${esc(cp.zone)}</td><td>${cp.method.toUpperCase()}</td>
        <td>${hora}${s && !s.serverTime ? ' *' : ''}</td><td>${gps}</td>
        <td class="${s ? 'ok' : 'pend'}">${s ? 'Verificado' : 'Pendiente'}</td></tr>`;
      })
      .join('');

    const incidentRows = shiftIncidents.length
      ? shiftIncidents
        .map(
          (i) =>
            `<tr><td>${esc(i.folio)}</td><td>${esc(i.category)}</td><td>${i.severity}</td><td>${esc(i.guardName)}</td><td>${i.status.replace('_', ' ')}</td></tr>`,
        )
        .join('')
      : '<tr><td colspan="5">Sin incidentes registrados en el turno.</td></tr>';

    const findingRows = openFindings.length
      ? openFindings
        .map(
          (f) =>
            `<tr><td>${esc(f.area)}</td><td>${esc(f.description)}</td><td>${esc(f.responsible)}</td><td>${f.dueAt ? esc(f.dueAt) : '—'}</td></tr>`,
        )
        .join('')
      : '<tr><td colspan="4">Sin hallazgos abiertos.</td></tr>';

    const photoBlocks = withPhoto
      .map((s) => {
        const cp = checkpoints.find((c) => c.id === s.checkpointId);
        return `<figure><img src="${s.photo}" onerror="this.style.display='none'" />
          <figcaption>${esc(cp ? `${cp.code} ${cp.name}` : s.checkpointId)} · ${time(s.serverTime ?? s.scannedAt)}</figcaption></figure>`;
      })
      .join('');

    return `
  <html><head><meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, Helvetica, Arial, sans-serif; color:#0B1730; padding:28px; }
    h1 { font-size:20px; margin:0; letter-spacing:-0.3px; }
    .kicker { font-size:10px; letter-spacing:2px; color:#0E7490; font-weight:700; }
    .muted { color:#5C6F8C; font-size:11px; }
    .grid { display:flex; gap:10px; margin:18px 0; }
    .box { flex:1; border:1px solid #D6E0EE; border-radius:10px; padding:10px; }
    .big { font-size:19px; font-weight:800; }
    table { width:100%; border-collapse:collapse; font-size:11px; margin-top:8px; }
    th { text-align:left; color:#5C6F8C; font-size:9px; letter-spacing:1px; border-bottom:1px solid #D6E0EE; padding:7px 4px; }
    td { padding:7px 4px; border-bottom:1px solid #EEF2F8; }
    .ok { color:#0F9D76; font-weight:700; }
    .pend { color:#C2410C; font-weight:700; }
    h2 { font-size:12px; letter-spacing:1.4px; color:#5C6F8C; margin:22px 0 6px; }
    .fotos { display:flex; flex-wrap:wrap; gap:10px; }
    figure { margin:0; width:31%; }
    figure img { width:100%; border-radius:8px; border:1px solid #D6E0EE; }
    figcaption { font-size:9px; color:#5C6F8C; margin-top:4px; }
  </style></head><body>
    <div class="kicker">RONDEX · REPORTE DE TURNO</div>
    <h1>${esc(site.name)} · ${esc(round.name)}</h1>
    <div class="muted">
      ${fullDate(new Date().toISOString())} · ventana ${time(round.windowStart)} a ${time(round.windowEnd)}
      ${session ? ` · ${esc(session.name)} · empleado ${esc(session.employeeNo)}` : ''}
    </div>
    <div class="grid">
      <div class="box"><div class="muted">CUMPLIMIENTO</div><div class="big">${pct(done, total)}%</div></div>
      <div class="box"><div class="muted">PUNTOS</div><div class="big">${done}/${total}</div></div>
      <div class="box"><div class="muted">INCIDENTES DEL TURNO</div><div class="big">${shiftIncidents.length}</div></div>
      <div class="box"><div class="muted">HALLAZGOS ABIERTOS</div><div class="big">${openFindings.length}</div></div>
    </div>
    <h2>PUNTOS DE LA RUTA</h2>
    <table><tr><th>PUNTO</th><th>ZONA</th><th>MÉTODO</th><th>HORA</th><th>GPS</th><th>ESTADO</th></tr>
    ${pointRows}
    </table>
    <div class="muted" style="margin-top:6px">* Hora del dispositivo: el punto todavía no se sincroniza con el servidor.</div>
    <h2>INCIDENTES DEL TURNO</h2>
    <table><tr><th>FOLIO</th><th>TIPO</th><th>SEVERIDAD</th><th>REPORTA</th><th>ESTADO</th></tr>
    ${incidentRows}
    </table>
    <h2>HALLAZGOS ABIERTOS</h2>
    <table><tr><th>ÁREA</th><th>HALLAZGO</th><th>RESPONSABLE</th><th>COMPROMISO</th></tr>
    ${findingRows}
    </table>
    ${photoBlocks ? `<h2>EVIDENCIA FOTOGRÁFICA</h2><div class="fotos">${photoBlocks}</div>` : ''}
    <p class="muted" style="margin-top:26px">
      Generado por Rondex · ${new Date().toLocaleString('es-MX')} · ${done} de ${total} puntos verificados ·
      ${openIncidents.length} incidentes sin cerrar.
    </p>
  </body></html>`;
  };

  const buildPdf = async () => {
    if (Platform.OS === 'web') {
      await Print.printAsync({ html: html() });
      return;
    }
    const { uri } = await Print.printToFileAsync({ html: html() });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Reporte de turno Rondex' });
    }
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      await buildPdf();
    } catch {
      /* el usuario canceló la impresión o no hay visor de PDF */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header back kicker="Cierre de ronda" title="Reporte de turno" subtitle={fullDate(new Date().toISOString())} />

      <Card glow>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Ring progress={total ? done / total : 0} size={82} stroke={8} color={C.success}>
            <Text style={{ color: C.text, fontSize: 19, fontWeight: '800' }}>{pct(done, total)}%</Text>
          </Ring>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[T.tiny, { color: C.success }]}>CUMPLIMIENTO DE LA RONDA</Text>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: '800' }}>{round.name}</Text>
            <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600' }}>
              {done} de {total} puntos · {shiftIncidents.length} incidentes del turno · {state.log.length} notas
            </Text>
          </View>
        </View>
      </Card>

      <SectionTitle>Detalle por punto</SectionTitle>
      <Card style={{ paddingVertical: 2 }}>
        {checkpoints.map((cp, i) => {
          const s = round.scans.find((x) => x.checkpointId === cp.id);
          return (
            <View key={cp.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 }}>
                <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '800', width: 38 }}>{cp.code}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: s ? C.silver : C.muted, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                    {cp.name}
                  </Text>
                  {s ? (
                    <Text style={{ color: C.mutedSoft, fontSize: 9.5, fontWeight: '600' }}>
                      {typeof s.distanceM === 'number' ? `${s.distanceM} m del punto` : 'sin GPS'}
                      {s.serverTime ? ' · hora del servidor' : ' · hora del dispositivo'}
                    </Text>
                  ) : null}
                </View>
                {s ? (
                  <Text style={{ color: C.success, fontSize: 11, fontWeight: '800' }}>
                    {time(s.serverTime ?? s.scannedAt)}
                  </Text>
                ) : (
                  <Chip label="pendiente" tone="warn" />
                )}
              </View>
            </View>
          );
        })}
      </Card>

      <SectionTitle>Hallazgos para otras áreas</SectionTitle>
      {openFindings.length ? (
        <View style={{ gap: 9 }}>
          {openFindings.map((f) => (
            <Card key={f.id} style={{ padding: 13 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <View
                  style={{
                    width: 28, height: 28, borderRadius: 9, backgroundColor: C.warnSoft,
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Ionicons name="construct" size={13} color={C.warn} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: C.silver, fontSize: 12.5, fontWeight: '700' }}>{f.description}</Text>
                  <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600' }}>
                    {f.area} · responsable {f.responsible}
                  </Text>
                </View>
                <Chip label="abierto" tone="warn" />
              </View>
            </Card>
          ))}
        </View>
      ) : (
        <Card>
          <Empty icon="checkmark-done-outline" text="Sin hallazgos abiertos registrados." />
        </Card>
      )}

      <Card tone={openIncidents.length ? 'danger' : 'success'} style={{ marginTop: S.lg, paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
          <Ionicons
            name={openIncidents.length ? 'alert-circle' : 'checkmark-circle'}
            size={16}
            color={openIncidents.length ? C.danger : C.success}
          />
          <Text
            style={{
              color: openIncidents.length ? C.danger : C.success,
              fontSize: 11.5, fontWeight: '700', flex: 1,
            }}
          >
            {openIncidents.length
              ? `${openIncidents.length} incidentes sin cerrar se incluyen en el reporte`
              : 'Sin incidentes abiertos en el turno'}
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: S.lg, gap: 9 }}>
        <Btn label="Generar PDF del turno" icon="document-text-outline" onPress={exportPdf} loading={busy} />
        <Btn label="Compartir PDF" icon="share-outline" variant="ghost" onPress={exportPdf} />
      </View>

      <Text style={{ color: C.mutedSoft, fontSize: 10, textAlign: 'center', marginTop: S.md, fontWeight: '600' }}>
        El PDF lleva la hora del servidor de cada punto, la distancia al punto cuando hay GPS y las fotos
        que ya están en Storage. {withPhoto.length} evidencia{withPhoto.length === 1 ? '' : 's'} adjunta{withPhoto.length === 1 ? '' : 's'}.
      </Text>
    </Screen>
  );
}
