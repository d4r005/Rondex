import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, Chip, Divider, Header, IconBtn, Screen, SectionTitle, StatTile } from '../src/components/ui';
import { PlantMap } from '../src/components/PlantMap';
import { useApp } from '../src/lib/store';
import { useBreakpoint } from '../src/lib/layout';
import { ago, pct, time } from '../src/lib/format';
import { C, R, S, T } from '../src/theme';

const GUARDS_TURNO = [
  { name: 'Miguel Ángel Ruiz', post: 'Recorrido A', done: 8, total: 12, late: false },
  { name: 'Ramiro Castañeda', post: 'Caseta principal', done: 12, total: 12, late: false },
  { name: 'Sofía Barrera', post: 'Recorrido B', done: 9, total: 12, late: true },
  { name: 'Iván Paredes', post: 'Andenes', done: 11, total: 12, late: false },
];

export default function Panel() {
  const router = useRouter();
  const { state, checkpoints, session } = useApp();
  const { wide } = useBreakpoint();
  const round = state.round;
  const statusOf = (id: string) => (round.scans.some((s) => s.checkpointId === id) ? 'ok' as const : 'pending' as const);
  const openIncidents = state.incidents.filter((i) => i.status !== 'cerrado');

  const stats = (
    <View style={{ flexDirection: 'row', gap: wide ? 12 : 9 }}>
      <StatTile value="96%" label="Cumplimiento" tone="success" icon="checkmark-done" />
      <StatTile value="3/6" label="Rondas hoy" tone="primary" icon="repeat" />
      <StatTile value={String(openIncidents.length)} label="Abiertos" tone="warn" icon="warning" />
      {wide ? <StatTile value="4" label="Guardias" tone="neutral" icon="people" /> : null}
    </View>
  );

  const map = (
    <>
      <SectionTitle action={<Text style={[T.tiny, { color: C.primary }]}>RUTA 3</Text>}>Mapa de la ronda</SectionTitle>
      <Card style={{ padding: wide ? 14 : 10 }}>
        <PlantMap checkpoints={checkpoints} statusOf={statusOf} height={wide ? 330 : 188} selected="cp-09" />
      </Card>
    </>
  );

  const guards = (
    <>
      <SectionTitle>Guardias en turno</SectionTitle>
      <Card style={{ paddingVertical: 2 }}>
        {GUARDS_TURNO.map((g, i) => {
          const p = pct(g.done, g.total);
          return (
            <View key={g.name}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: 11, paddingHorizontal: 14, gap: 7 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                  <View
                    style={{
                      width: 26, height: 26, borderRadius: 9, backgroundColor: C.surfaceAlt,
                      alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: C.primary, fontSize: 9.5, fontWeight: '800' }}>
                      {g.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                    </Text>
                  </View>
                  <Text style={{ color: C.silver, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    {g.name}
                  </Text>
                  <Chip label={g.late ? 'con retraso' : `${p}%`} tone={g.late ? 'warn' : 'success'} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                  <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: C.surfaceAlt }}>
                    <View
                      style={{
                        width: `${p}%`, height: 4, borderRadius: 2,
                        backgroundColor: g.late ? C.warn : C.success,
                      }}
                    />
                  </View>
                  <Text style={{ color: C.mutedSoft, fontSize: 9.5, fontWeight: '700' }}>
                    {g.done}/{g.total} · {g.post}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </Card>
    </>
  );

  const incidents = (
    <>
      <SectionTitle action={<Text style={[T.tiny, { color: C.primary }]}>VER TODOS</Text>}>Incidentes recientes</SectionTitle>
      <View style={{ gap: 9 }}>
        {state.incidents.map((inc) => (
          <Card key={inc.id} style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 30, height: 30, borderRadius: 10,
                  backgroundColor: inc.severity === 'alta' ? C.warnSoft : inc.severity === 'critica' ? C.dangerSoft : C.surfaceAlt,
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Ionicons
                  name="warning"
                  size={14}
                  color={inc.severity === 'alta' ? C.warn : inc.severity === 'critica' ? C.danger : C.muted}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: C.silver, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>{inc.category}</Text>
                <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
                  {inc.folio} · {ago(inc.createdAt)} · {inc.assignedTo ?? 'sin asignar'}
                </Text>
              </View>
              <Chip
                label={inc.status === 'cerrado' ? 'cerrado' : inc.status === 'en_proceso' ? 'en proceso' : 'abierto'}
                tone={inc.status === 'cerrado' ? 'success' : inc.status === 'en_proceso' ? 'primary' : 'warn'}
              />
            </View>
          </Card>
        ))}
      </View>
    </>
  );

  return (
    <Screen>
      <Header
        kicker={session?.role === 'admin' ? 'Administrador' : 'Vista supervisor'}
        title="Panel de la planta"
        subtitle="Cumplimiento y rondas en vivo"
        right={
          <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
            <Chip label="EN VIVO" tone="success" icon="radio-button-on" />
            <IconBtn icon="grid-outline" onPress={() => router.push('/(tabs)')} />
          </View>
        }
      />

      {wide ? (
        <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.7, minWidth: 0 }}>
            {stats}
            {map}
            {guards}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            {incidents}
            <Card style={{ marginTop: S.lg, paddingVertical: 11 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <Ionicons name="time-outline" size={14} color={C.mutedSoft} />
                <Text style={{ color: C.muted, fontSize: 11, fontWeight: '600', flex: 1 }}>
                  Actualizado {time(new Date().toISOString())}
                </Text>
                <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '700' }}>auto 30 s</Text>
              </View>
            </Card>
          </View>
        </View>
      ) : (
        <>
          {stats}
          {map}
          {guards}
          {incidents}
          <Card style={{ marginTop: S.lg, paddingVertical: 11 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <Ionicons name="time-outline" size={14} color={C.mutedSoft} />
              <Text style={{ color: C.muted, fontSize: 11, fontWeight: '600', flex: 1 }}>
                Última actualización {time(new Date().toISOString())}
              </Text>
              <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '700' }}>auto 30 s</Text>
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
