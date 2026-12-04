import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Empty, Header, Ring, Screen, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { fullDate, pct, time } from '../src/lib/format';
import { dayBounds } from '../src/lib/remote';
import { buildShiftReportHtml } from '../src/lib/report';
import { openHtmlInTab, printHtml } from '../src/lib/print';
import { C, S, T } from '../src/theme';

/**
 * Reporte de turno con el formato de inspección de instalaciones
 * (NAF-GL-EHS-031): matriz de puntos por hora, buen/mal estado y observaciones.
 *
 * El PDF se arma con los datos reales: si un punto no se verificó queda vacío
 * y cuenta como pendiente. No se rellena nada de ejemplo.
 */
export default function Reporte() {
  const { state, checkpoints, session, site, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const round = state.round;
  const done = round.scans.length;
  const total = round.checkpointIds.length;
  const openFindings = state.findings.filter((f) => f.status === 'abierto');

  const { from, to } = dayBounds();
  const shiftIncidents = state.incidents.filter((i) => i.createdAt >= from && i.createdAt < to);
  const openIncidents = shiftIncidents.filter((i) => i.status !== 'cerrado');
  const withPhoto = round.scans.filter((s) => s.photo && s.photo !== 'demo');

  // El guardia reporta sus rondas; el supervisor y el administrador ven todas.
  const ownRounds = session?.role === 'guardia'
    ? state.dayRounds.filter((r) => r.guardId === session.id)
    : state.dayRounds;

  const html = () =>
    buildShiftReportHtml({
      site: { name: site.name, code: site.code },
      guard: session ? { name: session.name, employeeNo: session.employeeNo } : null,
      routeName: round.name.split(' · ')[0],
      rounds: ownRounds.map((r) => ({ id: r.id, windowStart: r.windowStart, windowEnd: r.windowEnd })),
      currentRound: { id: '', windowStart: round.windowStart, windowEnd: round.windowEnd },
      checkpoints,
      scans: state.dayScans.length ? state.dayScans : round.scans,
      incidents: shiftIncidents,
      findings: openFindings,
    });

  const exportPdf = async () => {
    setBusy(true);
    try {
      await refresh().catch(() => undefined);
      await printHtml(html(), 'Reporte de turno Rondex');
    } catch {
      /* el usuario canceló la impresión o no hay visor de PDF */
    } finally {
      setBusy(false);
    }
  };

  const openReport = () => {
    openHtmlInTab(html());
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
        <Btn
          label={Platform.OS === 'web' ? 'Imprimir o guardar en PDF' : 'Compartir PDF del turno'}
          icon="document-text-outline"
          onPress={exportPdf}
          loading={busy}
        />
        {Platform.OS === 'web' ? (
          <Btn label="Abrir reporte en otra pestaña" icon="open-outline" variant="ghost" onPress={openReport} />
        ) : null}
      </View>

      <Text style={{ color: C.mutedSoft, fontSize: 10, textAlign: 'center', marginTop: S.md, fontWeight: '600' }}>
        El PDF lleva la hora del servidor de cada punto, la distancia al punto cuando hay GPS y las fotos
        que ya están en Storage. {withPhoto.length} evidencia{withPhoto.length === 1 ? '' : 's'} adjunta{withPhoto.length === 1 ? '' : 's'}.
      </Text>
    </Screen>
  );
}
