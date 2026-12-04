import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, IconBtn, MARK, Ring, Screen, SectionTitle, StatTile } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { ago, countdown, pct, time } from '../../src/lib/format';
import { C, R, S, T } from '../../src/theme';

const QUICK = [
  { key: 'incidente', label: 'Reportar incidente', icon: 'warning', color: C.warn, href: '/incidente/nuevo' },
  { key: 'bitacora', label: 'Libro de novedades', icon: 'create', color: C.primary, href: '/bitacora' },
  { key: 'caseta', label: 'Visita en caseta', icon: 'people', color: '#8B7CF6', href: '/caseta' },
  { key: 'sos', label: 'Botón SOS', icon: 'alert-circle', color: C.danger, href: '/sos' },
] as const;

export default function Turno() {
  const router = useRouter();
  const { state, checkpoints, session, site, pending } = useApp();
  const round = state.round;
  const done = round.scans.length;
  const total = round.checkpointIds.length;
  const progress = done / total;
  const next = checkpoints.find((c) => !round.scans.some((s) => s.checkpointId === c.id));
  const openIncidents = state.incidents.filter((i) => i.status !== 'cerrado').length;
  const lastScan = [...round.scans].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))[0];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 4 }}>
        <Image source={MARK} style={{ width: 34, height: 34 }} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <Text style={[T.h3, { letterSpacing: -0.2 }]}>{site.name}</Text>
          <Text style={[T.small, { fontSize: 11, color: C.mutedSoft }]}>
            {session?.shift ?? 'Sin turno'} · {site.code}
          </Text>
        </View>
        <IconBtn
          icon="notifications-outline"
          badge={openIncidents}
          onPress={() => {
            const newest = state.incidents.find((i) => i.status !== 'cerrado') ?? state.incidents[0];
            router.push((newest ? `/incidente/${newest.id}` : '/incidente/nuevo') as never);
          }}
        />
        <View
          style={{
            width: 38, height: 38, borderRadius: 12, backgroundColor: C.surfaceAlt,
            borderWidth: 1, borderColor: C.primaryLine, alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Text style={{ color: C.primary, fontWeight: '800', fontSize: 13 }}>{session?.initials ?? 'MR'}</Text>
        </View>
      </View>

      <Card glow style={{ marginTop: S.lg }}>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Ring progress={progress} size={88} stroke={8}>
            <Text style={{ color: C.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.8 }}>
              {pct(done, total)}%
            </Text>
            <Text style={{ color: C.mutedSoft, fontSize: 9, fontWeight: '700' }}>AVANCE</Text>
          </Ring>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={[T.tiny, { color: C.primary }]}>
              RONDA {round.index} DE {round.total}
            </Text>
            <Text style={[T.h2, { fontSize: 19 }]}>{round.name.split('·')[1]?.trim() ?? round.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
              <Chip label="En curso" tone="primary" icon="radio-button-on" />
              <Chip label={`cierra ${time(round.windowEnd)}`} tone={countdown(round.windowEnd).startsWith('-') ? 'danger' : 'neutral'} />
            </View>
            <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600', marginTop: 2 }}>
              {done} de {total} puntos verificados
            </Text>
          </View>
        </View>

        <Divider style={{ marginVertical: 14 }} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="time-outline" size={14} color={C.mutedSoft} />
          <Text style={{ color: C.muted, fontSize: 12, fontWeight: '600', flex: 1 }}>
            Tiempo restante de la ventana
          </Text>
          <Text
            style={{
              color: countdown(round.windowEnd).startsWith('-') ? C.danger : C.text,
              fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'],
            }}
          >
            {countdown(round.windowEnd)}
          </Text>
        </View>
      </Card>

      {next ? (
        <Card style={{ marginTop: S.md }} onPress={() => router.push(`/punto/${next.id}`)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
            <View
              style={{
                width: 44, height: 44, borderRadius: 14, backgroundColor: C.primaryGlow,
                borderWidth: 1, borderColor: C.primaryLine, alignItems: 'center', justifyContent: 'center',
              }}
            >
              <Ionicons name="location" size={20} color={C.primary} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[T.tiny, { color: C.mutedSoft }]}>SIGUIENTE PUNTO</Text>
              <Text style={[T.h3, { fontSize: 15 }]} numberOfLines={1}>{next.name}</Text>
              <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600' }}>
                {next.code} · {next.zone} · riesgo {next.risk === 3 ? 'alto' : next.risk === 2 ? 'medio' : 'bajo'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.mutedSoft} />
          </View>
        </Card>
      ) : (
        <Card tone="success" style={{ marginTop: S.md }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Ionicons name="checkmark-circle" size={26} color={C.success} />
            <Text style={{ flex: 1, color: C.silver, fontWeight: '700', fontSize: 13 }}>
              Ronda completa. Cierra la ronda para enviar el reporte.
            </Text>
          </View>
        </Card>
      )}

      <SectionTitle>Acciones rápidas</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {QUICK.map((q) => (
          <Pressable
            key={q.key}
            onPress={() => router.push(q.href as never)}
            style={({ pressed }) => [{
              width: '48.2%', backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1,
              borderColor: q.key === 'sos' ? 'rgba(240,68,56,0.35)' : C.line,
              padding: 13, gap: 9, opacity: pressed ? 0.85 : 1,
            }]}
          >
            <View
              style={{
                width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                backgroundColor: `${q.color}1F`,
              }}
            >
              <Ionicons name={q.icon as never} size={16} color={q.color} />
            </View>
            <Text style={{ color: q.key === 'sos' ? C.danger : C.silver, fontSize: 12, fontWeight: '700' }}>
              {q.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle>Turno de hoy</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 9 }}>
        <StatTile
          value={`${pct(done, total)}%`}
          label="Cumplimiento"
          tone={pct(done, total) >= 90 ? 'success' : done ? 'primary' : 'neutral'}
          icon="checkmark-done"
        />
        <StatTile value={String(openIncidents)} label="Incidentes" tone="warn" icon="warning" />
        <StatTile value={String(pending)} label="Sin enviar" tone={pending ? 'danger' : 'neutral'} icon="cloud-offline" />
      </View>

      <SectionTitle action={<Text style={[T.tiny, { color: C.primary }]}>VER TODO</Text>}>
        Actividad reciente
      </SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {lastScan ? (
          <ActivityRow
            icon="qr-code"
            color={C.success}
            title={`${checkpoints.find((c) => c.id === lastScan.checkpointId)?.name ?? 'Punto'} verificado`}
            meta={`${time(lastScan.scannedAt)} · GPS ${lastScan.gpsOk ? 'en sitio' : 'fuera de rango'}`}
          />
        ) : null}
        {state.incidents[0] ? (
          <>
            <Divider />
            <ActivityRow
              icon="warning"
              color={C.warn}
              title={`${state.incidents[0].category} · ${state.incidents[0].folio}`}
              meta={`${ago(state.incidents[0].createdAt)} · ${state.incidents[0].status.replace('_', ' ')}`}
            />
          </>
        ) : null}
        {state.log[0] ? (
          <>
            <Divider />
            <ActivityRow
              icon="book"
              color={C.primary}
              title={state.log[0].text}
              meta={`${state.log[0].author} · ${ago(state.log[0].createdAt)}`}
            />
          </>
        ) : null}
      </Card>
    </Screen>
  );
}

function ActivityRow({
  icon, color, title, meta,
}: {
  icon: string; color: string; title: string; meta: string;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 11, paddingVertical: 11, alignItems: 'center' }}>
      <View
        style={{
          width: 30, height: 30, borderRadius: 9, backgroundColor: `${color}1C`,
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Ionicons name={icon as never} size={14} color={color} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.silver, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
        <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600' }}>{meta}</Text>
      </View>
    </View>
  );
}
