import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Header, Screen, SectionTitle } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { ago, time } from '../../src/lib/format';
import { C, R, S, T } from '../../src/theme';

const SEV: Record<string, { label: string; tone: 'success' | 'primary' | 'warn' | 'danger' }> = {
  baja: { label: 'Baja', tone: 'success' },
  media: { label: 'Media', tone: 'primary' },
  alta: { label: 'Alta', tone: 'warn' },
  critica: { label: 'Crítica', tone: 'danger' },
};

export default function DetalleIncidente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, checkpoints } = useApp();
  const inc = state.incidents.find((i) => i.id === id) ?? state.incidents[0];
  const cp = checkpoints.find((c) => c.id === inc.checkpointId);

  const steps = [
    { label: 'Reportado por el guardia', at: time(inc.createdAt), done: true, icon: 'create' },
    { label: 'Supervisor notificado', at: time(inc.createdAt), done: true, icon: 'notifications' },
    {
      label: inc.assignedTo ? `Asignado a ${inc.assignedTo}` : 'Sin asignar',
      at: inc.assignedTo ? 'hoy' : 'pendiente',
      done: Boolean(inc.assignedTo),
      icon: 'people',
    },
    {
      label: inc.status === 'cerrado' ? 'Cerrado con evidencia' : 'Cierre pendiente',
      at: inc.status === 'cerrado' ? 'hoy' : '—',
      done: inc.status === 'cerrado',
      icon: 'checkmark-done',
    },
  ];

  return (
    <Screen>
      <Header back kicker={inc.folio} title={inc.category} subtitle={`${ago(inc.createdAt)} · ${inc.guardName}`} />

      <Card glow>
        <View style={{ flexDirection: 'row', gap: 7, marginBottom: 12 }}>
          <Chip label={SEV[inc.severity].label} tone={SEV[inc.severity].tone} icon="alert" />
          <Chip
            label={inc.status === 'abierto' ? 'Abierto' : inc.status === 'en_proceso' ? 'En proceso' : 'Cerrado'}
            tone={inc.status === 'cerrado' ? 'success' : inc.status === 'en_proceso' ? 'primary' : 'warn'}
          />
          {cp ? <Chip label={cp.code} tone="neutral" /> : null}
        </View>
        <Text style={{ color: C.silver, fontSize: 13.5, lineHeight: 21, fontWeight: '500' }}>{inc.description}</Text>

        <Divider style={{ marginVertical: 13 }} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="location-outline" size={14} color={C.mutedSoft} />
          <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600', flex: 1 }}>
            {cp ? `${cp.name} · ${cp.zone}` : 'Sin punto asociado'}
          </Text>
          <Text style={{ color: C.mutedSoft, fontSize: 11, fontWeight: '700' }}>{time(inc.createdAt)}</Text>
        </View>
      </Card>

      {inc.photo ? (
        <>
          <SectionTitle>Evidencia</SectionTitle>
          <View
            style={{
              height: 140, borderRadius: R.lg, backgroundColor: '#0A1A2E', borderWidth: 1,
              borderColor: C.primaryLine, alignItems: 'center', justifyContent: 'center', gap: 6,
            }}
          >
            <Ionicons name="image" size={26} color={C.primary} />
            <Text style={{ color: C.muted, fontSize: 11, fontWeight: '700' }}>foto_incidente.jpg</Text>
            <Text style={{ color: C.mutedSoft, fontSize: 10 }}>sellada con hora, GPS y guardia</Text>
          </View>
        </>
      ) : null}

      <SectionTitle>Seguimiento</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 6 }}>
        {steps.map((s, i) => (
          <View key={s.label}>
            {i > 0 ? <Divider style={{ marginLeft: 40 }} /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }}>
              <View
                style={{
                  width: 26, height: 26, borderRadius: 9,
                  backgroundColor: s.done ? C.successSoft : C.surfaceAlt,
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Ionicons name={s.icon as never} size={13} color={s.done ? C.success : C.mutedSoft} />
              </View>
              <Text style={{ color: s.done ? C.silver : C.mutedSoft, fontSize: 12.5, fontWeight: '700', flex: 1 }}>
                {s.label}
              </Text>
              <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '700' }}>{s.at}</Text>
            </View>
          </View>
        ))}
      </Card>

      <View style={{ marginTop: S.lg, gap: 9 }}>
        <Btn label="Adjuntar seguimiento" icon="camera-outline" variant="subtle" small />
        <Btn label="Cerrar incidente" icon="checkmark-done-outline" variant="ghost" small />
      </View>
    </Screen>
  );
}
