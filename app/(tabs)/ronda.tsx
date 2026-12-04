import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Header, Screen, SectionTitle } from '../../src/components/ui';
import { PlantMap, VistaSwitch } from '../../src/components/PlantMap';
import type { Vista } from '../../src/components/PlantMap';
import { useApp } from '../../src/lib/store';
import { pct, time } from '../../src/lib/format';
import { C, R, S, T } from '../../src/theme';

export default function Ronda() {
  const router = useRouter();
  const { state, checkpoints, pending } = useApp();
  const [vista, setVista] = useState<Vista>('general');
  const round = state.round;
  const scanOf = (id: string) => round.scans.find((s) => s.checkpointId === id);
  const done = round.scans.length;
  const late = round.windowEnd < new Date().toISOString();

  const statusOf = (id: string) => {
    if (scanOf(id)) return 'ok' as const;
    if (late) return 'late' as const;
    return 'pending' as const;
  };

  return (
    <Screen>
      <Header
        title="Ronda en curso"
        subtitle={`${round.name} · ventana ${time(round.windowStart)} a ${time(round.windowEnd)}`}
        kicker="Planta NAF"
        right={<Chip label={`${done}/${round.checkpointIds.length}`} tone="primary" />}
      />

      {pending > 0 ? (
        <Card tone="warn" style={{ marginBottom: S.md, paddingVertical: 11 }}>
          <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
            <Ionicons name="cloud-offline" size={16} color={C.warn} />
            <Text style={{ color: C.warn, fontSize: 11.5, fontWeight: '700', flex: 1 }}>
              {pending} registro{pending === 1 ? '' : 's'} en cola. Se envía al recuperar señal.
            </Text>
          </View>
        </Card>
      ) : null}

      <Card style={{ padding: 10 }}>
        <PlantMap
          checkpoints={checkpoints}
          statusOf={statusOf}
          vista={vista}
          height={vista === 'detalle' ? 400 : 196}
        />
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            gap: 10, paddingHorizontal: 6, paddingTop: 6, flexWrap: 'wrap',
          }}
        >
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Legend color={C.success} label="Verificado" />
            <Legend color="#4A5E7E" label="Pendiente" />
            <Legend color={C.danger} label="Fuera de ventana" />
          </View>
          <VistaSwitch vista={vista} onChange={setVista} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 9, marginTop: S.md }}>
        <Card style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 12 }}>
          <Text style={[T.tiny, { color: C.mutedSoft }]}>AVANCE</Text>
          <Text style={{ color: C.text, fontSize: 19, fontWeight: '800', marginTop: 3 }}>
            {pct(done, round.checkpointIds.length)}%
          </Text>
        </Card>
        <Card style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 12 }}>
          <Text style={[T.tiny, { color: C.mutedSoft }]}>RESTANTES</Text>
          <Text style={{ color: C.primary, fontSize: 19, fontWeight: '800', marginTop: 3 }}>
            {round.checkpointIds.length - done}
          </Text>
        </Card>
        <Card style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 12 }}>
          <Text style={[T.tiny, { color: C.mutedSoft }]}>VENTANA</Text>
          <Text style={{ color: late ? C.danger : C.text, fontSize: 19, fontWeight: '800', marginTop: 3 }}>
            {late ? 'Vencida' : 'Abierta'}
          </Text>
        </Card>
      </View>

      <SectionTitle>Puntos de la ruta</SectionTitle>
      <Card style={{ paddingVertical: 2, paddingHorizontal: 0 }}>
        {checkpoints.map((cp, i) => {
          const scan = scanOf(cp.id);
          const st = statusOf(cp.id);
          return (
            <View key={cp.id}>
              {i > 0 ? <Divider style={{ marginLeft: 52 }} /> : null}
              <Pressable
                onPress={() => router.push(`/punto/${cp.id}`)}
                style={({ pressed }) => [{
                  flexDirection: 'row', alignItems: 'center', gap: 12,
                  paddingVertical: 12, paddingHorizontal: 14, opacity: pressed ? 0.7 : 1,
                }]}
              >
                <View
                  style={{
                    width: 30, height: 30, borderRadius: 10,
                    backgroundColor: st === 'ok' ? C.successSoft : st === 'late' ? C.dangerSoft : C.surfaceAlt,
                    alignItems: 'center', justifyContent: 'center',
                    borderWidth: 1, borderColor: st === 'ok' ? 'rgba(45,212,167,0.4)' : C.lineSoft,
                  }}
                >
                  {st === 'ok' ? (
                    <Ionicons name="checkmark" size={15} color={C.success} />
                  ) : (
                    <Text style={{ color: st === 'late' ? C.danger : C.muted, fontSize: 11.5, fontWeight: '800' }}>
                      {String(i + 1).padStart(2, '0')}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: st === 'ok' ? C.silver : C.text, fontSize: 13.5, fontWeight: '700' }} numberOfLines={1}>
                    {cp.name}
                  </Text>
                  <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600' }}>
                    {cp.code} · {cp.zone} · {cp.method.toUpperCase()}
                    {cp.requiresPhoto ? ' · foto' : ''}
                  </Text>
                </View>
                {scan ? (
                  <Text style={{ color: C.success, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                    {time(scan.scannedAt)}
                  </Text>
                ) : (
                  <Chip label={st === 'late' ? 'vencido' : 'pendiente'} tone={st === 'late' ? 'danger' : 'neutral'} />
                )}
              </Pressable>
            </View>
          );
        })}
      </Card>

      <View style={{ marginTop: S.lg, gap: 9 }}>
        <Btn label="Escanear punto de control" icon="qr-code-outline" onPress={() => router.push('/escanear')} />
        <Btn
          label="Cerrar ronda y enviar reporte"
          variant="ghost"
          icon="document-text-outline"
          onPress={() => router.push('/reporte')}
        />
      </View>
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
