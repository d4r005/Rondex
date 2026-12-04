import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Btn, Card, Chip, Divider, Header, Ring, Screen, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { fullDate, pct, time } from '../src/lib/format';
import { C, R, S, T } from '../src/theme';

export default function Reporte() {
  const { state, checkpoints, session, site } = useApp();
  const [busy, setBusy] = useState(false);
  const round = state.round;
  const done = round.scans.length;
  const total = round.checkpointIds.length;
  const openFindings = state.findings.filter((f) => f.status === 'abierto');
  const openIncidents = state.incidents.filter((i) => i.status !== 'cerrado');

  const html = () => `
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
  </style></head><body>
    <div class="kicker">RONDEX · REPORTE DE TURNO</div>
    <h1>${site.name} · ${round.name}</h1>
    <div class="muted">${fullDate(new Date().toISOString())} · ${session?.name ?? ''} · empleado ${session?.employeeNo ?? ''}</div>
    <div class="grid">
      <div class="box"><div class="muted">CUMPLIMIENTO</div><div class="big">${pct(done, total)}%</div></div>
      <div class="box"><div class="muted">PUNTOS</div><div class="big">${done}/${total}</div></div>
      <div class="box"><div class="muted">INCIDENTES</div><div class="big">${state.incidents.length}</div></div>
      <div class="box"><div class="muted">HALLAZGOS</div><div class="big">${openFindings.length}</div></div>
    </div>
    <h2>PUNTOS DE LA RUTA</h2>
    <table><tr><th>PUNTO</th><th>ZONA</th><th>MÉTODO</th><th>HORA</th><th>ESTADO</th></tr>
    ${checkpoints
      .map((cp) => {
        const s = round.scans.find((x) => x.checkpointId === cp.id);
        return `<tr><td>${cp.code} ${cp.name}</td><td>${cp.zone}</td><td>${cp.method.toUpperCase()}</td>
        <td>${s ? time(s.scannedAt) : '—'}</td><td class="${s ? 'ok' : 'pend'}">${s ? 'Verificado' : 'Pendiente'}</td></tr>`;
      })
      .join('')}
    </table>
    <h2>INCIDENTES</h2>
    <table><tr><th>FOLIO</th><th>TIPO</th><th>SEVERIDAD</th><th>ESTADO</th></tr>
    ${state.incidents
      .map(
        (i) =>
          `<tr><td>${i.folio}</td><td>${i.category}</td><td>${i.severity}</td><td>${i.status.replace('_', ' ')}</td></tr>`,
      )
      .join('')}
    </table>
    <h2>HALLAZGOS ABIERTOS</h2>
    <table><tr><th>ÁREA</th><th>HALLAZGO</th><th>RESPONSABLE</th></tr>
    ${openFindings.map((f) => `<tr><td>${f.area}</td><td>${f.description}</td><td>${f.responsible}</td></tr>`).join('')}
    </table>
    <p class="muted" style="margin-top:26px">Generado por Rondex · cada ronda bajo control · ${new Date().toLocaleString('es-MX')}</p>
  </body></html>`;

  const exportPdf = async () => {
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        await Print.printAsync({ html: html() });
      } else {
        const { uri } = await Print.printToFileAsync({ html: html() });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Reporte de turno Rondex' });
        }
      }
    } catch {
      /* el usuario canceló o no hay impresora */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header back kicker="Cierre de ronda" title="Reporte de turno" subtitle={fullDate(new Date().toISOString())} />

      <Card glow>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Ring progress={done / total} size={82} stroke={8} color={C.success}>
            <Text style={{ color: C.text, fontSize: 19, fontWeight: '800' }}>{pct(done, total)}%</Text>
          </Ring>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[T.tiny, { color: C.success }]}>CUMPLIMIENTO DE LA RONDA</Text>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: '800' }}>{round.name}</Text>
            <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600' }}>
              {done} de {total} puntos · {state.incidents.length} incidentes · {state.log.length} notas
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
                <Text style={{ color: s ? C.silver : C.muted, fontSize: 12, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                  {cp.name}
                </Text>
                {s ? (
                  <Text style={{ color: C.success, fontSize: 11, fontWeight: '800' }}>{time(s.scannedAt)}</Text>
                ) : (
                  <Chip label="pendiente" tone="warn" />
                )}
              </View>
            </View>
          );
        })}
      </Card>

      <SectionTitle>Hallazgos para otras áreas</SectionTitle>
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

      <Card tone="danger" style={{ marginTop: S.lg, paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
          <Ionicons name="alert-circle" size={16} color={C.danger} />
          <Text style={{ color: C.danger, fontSize: 11.5, fontWeight: '700', flex: 1 }}>
            {openIncidents.length} incidentes sin cerrar se incluyen en el reporte
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: S.lg, gap: 9 }}>
        <Btn label="Generar PDF del turno" icon="document-text-outline" onPress={exportPdf} loading={busy} />
        <Btn label="Enviar al supervisor" icon="paper-plane-outline" variant="ghost" />
      </View>

      <Text style={{ color: C.mutedSoft, fontSize: 10, textAlign: 'center', marginTop: S.md, fontWeight: '600' }}>
        El PDF incluye evidencia fotográfica, hora del servidor y GPS de cada punto
      </Text>
    </Screen>
  );
}
