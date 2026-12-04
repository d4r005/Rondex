import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, Chip, Divider, Empty, Header, IconBtn, Screen, SectionTitle, StatTile } from '../src/components/ui';
import { PlantMap, VistaSwitch } from '../src/components/PlantMap';
import type { Vista } from '../src/components/PlantMap';
import { useApp } from '../src/lib/store';
import { useBreakpoint } from '../src/lib/layout';
import { ago, pct, time } from '../src/lib/format';
import { C, R, S, T } from '../src/theme';

/**
 * Panel del supervisor.
 *
 * Todo lo que se muestra sale de Supabase (rondas, escaneos, incidentes y
 * personal del sitio) o de lo capturado en este dispositivo. Si todavía no
 * hay operación registrada, las tarjetas muestran su estado vacío en vez de
 * cifras de ejemplo.
 */
export default function Panel() {
  const router = useRouter();
  const { state, checkpoints, session, staff, refresh } = useApp();
  const { wide } = useBreakpoint();
  const [updatedAt, setUpdatedAt] = useState<string>(new Date().toISOString());
  const [vista, setVista] = useState<Vista>('general');
  const round = state.round;
  const now = Date.now();

  // El panel se refresca solo cada 30 s contra el servidor.
  useEffect(() => {
    const tick = () => {
      refresh().then(() => setUpdatedAt(new Date().toISOString())).catch(() => undefined);
    };
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  const inWindow = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= new Date(round.windowStart).getTime() && t < new Date(round.windowEnd).getTime();
  };

  const windowScans = state.dayScans.filter((s) => inWindow(s.scannedAt));
  const windowRounds = state.dayRounds.filter((r) => inWindow(r.windowStart));
  const verified = windowScans.length;
  const expected = checkpoints.length * Math.max(windowRounds.length, windowScans.length ? 1 : 0);
  const cumplimiento = expected ? pct(verified, expected) : 0;

  const guardsOnDuty = useMemo(
    () => staff.filter((p) => p.active && p.role === 'guardia'),
    [staff],
  );
  const openIncidents = state.incidents.filter((i) => i.status !== 'cerrado');
  const roundsDone = state.dayRounds.filter((r) => r.status === 'completada').length;

  const statusOf = (id: string) =>
    windowScans.some((s) => s.checkpointId === id) ? 'ok' as const : 'pending' as const;

  const stats = (
    <View style={{ flexDirection: 'row', gap: wide ? 12 : 9 }}>
      <StatTile
        value={`${cumplimiento}%`}
        label="Cumplimiento"
        tone={cumplimiento >= 90 ? 'success' : cumplimiento > 0 ? 'primary' : 'neutral'}
        icon="checkmark-done"
      />
      <StatTile
        value={`${roundsDone}/${state.dayRounds.length}`}
        label="Rondas hoy"
        tone={state.dayRounds.length ? 'primary' : 'neutral'}
        icon="repeat"
      />
      <StatTile
        value={String(openIncidents.length)}
        label="Abiertos"
        tone={openIncidents.length ? 'warn' : 'neutral'}
        icon="warning"
      />
      {wide ? (
        <StatTile
          value={String(guardsOnDuty.length)}
          label="Guardias"
          tone={guardsOnDuty.length ? 'neutral' : 'neutral'}
          icon="people"
        />
      ) : null}
    </View>
  );

  const map = (
    <>
      <SectionTitle action={<Text style={[T.tiny, { color: C.primary }]}>RONDA {round.index}</Text>}>
        Mapa de la ronda
      </SectionTitle>
      <Card style={{ padding: wide ? 14 : 10 }}>
        <PlantMap
          checkpoints={checkpoints}
          statusOf={statusOf}
          vista={vista}
          height={vista === 'detalle' ? (wide ? 520 : 400) : wide ? 330 : 188}
        />
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            gap: 10, paddingHorizontal: 6, paddingTop: 8, flexWrap: 'wrap',
          }}
        >
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Legend color={C.success} label="Verificado" />
            <Legend color="#4A5E7E" label="Pendiente" />
          </View>
          <VistaSwitch vista={vista} onChange={setVista} />
        </View>
        {vista === 'detalle' ? (
          <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600', paddingHorizontal: 6, paddingTop: 6 }}>
            Acercamiento a oficinas, laboratorio y comedor: los 7 puntos de esas áreas, en su lugar del dibujo.
          </Text>
        ) : null}
      </Card>
    </>
  );

  const guards = (
    <>
      <SectionTitle>Guardias en turno</SectionTitle>
      <Card style={{ paddingVertical: guardsOnDuty.length ? 2 : 0 }}>
        {guardsOnDuty.length ? (
          guardsOnDuty.map((g, i) => {
            const ownRound = state.dayRounds.find(
              (r) => r.guardId === g.id && new Date(r.windowStart).getTime() === new Date(round.windowStart).getTime(),
            );
            const done = ownRound ? state.dayScans.filter((s) => s.roundId === ownRound.id).length : 0;
            const total = checkpoints.length || 1;
            const p = pct(done, total);
            const late = Boolean(ownRound) && new Date(round.windowEnd).getTime() < now && done < total;
            return (
              <View key={g.id}>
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
                        {g.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                      </Text>
                    </View>
                    <Text style={{ color: C.silver, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                      {g.fullName}
                    </Text>
                    <Chip
                      label={ownRound ? (late ? 'con retraso' : `${p}%`) : 'sin ronda'}
                      tone={ownRound ? (late ? 'warn' : 'success') : 'neutral'}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                    <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: C.surfaceAlt }}>
                      <View
                        style={{
                          width: `${p}%`, height: 4, borderRadius: 2,
                          backgroundColor: late ? C.warn : C.success,
                        }}
                      />
                    </View>
                    <Text style={{ color: C.mutedSoft, fontSize: 9.5, fontWeight: '700' }}>
                      {done}/{total} · empleado {g.employeeNo}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        ) : (
          <Empty icon="people-outline" text="Todavía no hay guardias activos en profiles." />
        )}
      </Card>
    </>
  );

  const incidents = (
    <>
      <SectionTitle>Incidentes recientes</SectionTitle>
      {state.incidents.length ? (
        <View style={{ gap: 9 }}>
          {state.incidents.slice(0, 8).map((inc) => (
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
      ) : (
        <Card>
          <Empty icon="shield-checkmark-outline" text="Sin incidentes registrados en el sitio." />
        </Card>
      )}
    </>
  );

  const footer = (
    <Card style={{ marginTop: S.lg, paddingVertical: 11 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <Ionicons name="time-outline" size={14} color={C.mutedSoft} />
        <Text style={{ color: C.muted, fontSize: 11, fontWeight: '600', flex: 1 }}>
          Actualizado {time(updatedAt)}
        </Text>
        <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '700' }}>auto 30 s</Text>
      </View>
    </Card>
  );

  return (
    <Screen>
      <Header
        kicker={session?.role === 'admin' ? 'Administrador' : 'Vista supervisor'}
        title="Panel de la planta"
        subtitle={`${round.name} · ${time(round.windowStart)} a ${time(round.windowEnd)}`}
        right={
          <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
            <Chip label={state.dayRounds.length ? 'EN VIVO' : 'SIN DATOS'} tone={state.dayRounds.length ? 'success' : 'neutral'} icon="radio-button-on" />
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
            {footer}
          </View>
        </View>
      ) : (
        <>
          {stats}
          {map}
          {guards}
          {incidents}
          {footer}
        </>
      )}
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ color: C.mutedSoft, fontSize: 9.5, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}
