import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Btn, Card, Chip, Field, Header, Screen } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { Severity } from '../../src/lib/types';
import { C, R, S, T } from '../../src/theme';

const CATEGORIES = [
  { key: 'Acceso no autorizado', icon: 'walk' },
  { key: 'Puerta o portón abierto', icon: 'lock-open' },
  { key: 'Falla de infraestructura', icon: 'construct' },
  { key: 'Intento de robo', icon: 'hand-left' },
  { key: 'Emergencia o incendio', icon: 'flame' },
  { key: 'Objeto sospechoso', icon: 'cube' },
  { key: 'Falla de equipo', icon: 'hardware-chip' },
  { key: 'Otro', icon: 'ellipsis-horizontal' },
];

const SEVERITIES: { key: Severity; label: string; color: string }[] = [
  { key: 'baja', label: 'Baja', color: C.success },
  { key: 'media', label: 'Media', color: C.primary },
  { key: 'alta', label: 'Alta', color: C.warn },
  { key: 'critica', label: 'Crítica', color: C.danger },
];

export default function NuevoIncidente() {
  const router = useRouter();
  const { addIncident, checkpoints } = useApp();
  const [category, setCategory] = useState(CATEGORIES[0].key);
  const [severity, setSeverity] = useState<Severity>('media');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [cp, setCp] = useState<string | undefined>(checkpoints[0].id);

  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
      const res = await ImagePicker.launchCameraAsync({ quality: 0.5 });
      if (!res.canceled && res.assets?.[0]?.uri) setPhoto(res.assets[0].uri);
    } catch {
      setPhoto('demo');
    }
  };

  const submit = () => {
    if (!description.trim()) return;
    addIncident({ category, severity, description: description.trim(), checkpointId: cp, photo });
    router.replace('/(tabs)');
  };

  return (
    <Screen>
      <Header back kicker="Nuevo reporte" title="Reportar incidente" subtitle="Se notifica al supervisor al instante" />

      <Text style={[T.tiny, { color: C.muted, marginBottom: S.sm }]}>TIPO DE EVENTO</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <Pressable
              key={c.key}
              onPress={() => setCategory(c.key)}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 6,
                paddingHorizontal: 11, paddingVertical: 9, borderRadius: R.sm,
                backgroundColor: active ? C.primaryGlow : C.surface,
                borderWidth: 1, borderColor: active ? C.primaryLine : C.line,
                width: '48.6%',
              }}
            >
              <Ionicons name={c.icon as never} size={13} color={active ? C.primary : C.muted} />
              <Text
                style={{ color: active ? C.primary : C.muted, fontSize: 10.5, fontWeight: '800', flex: 1 }}
                numberOfLines={1}
              >
                {c.key}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[T.tiny, { color: C.muted, marginTop: S.xl, marginBottom: S.sm }]}>SEVERIDAD</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {SEVERITIES.map((s) => {
          const active = severity === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => setSeverity(s.key)}
              style={{
                flex: 1, paddingVertical: 11, borderRadius: R.sm, alignItems: 'center', gap: 4,
                backgroundColor: active ? `${s.color}1F` : C.surface,
                borderWidth: 1, borderColor: active ? `${s.color}88` : C.line,
              }}
            >
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: s.color }} />
              <Text style={{ color: active ? s.color : C.muted, fontSize: 10.5, fontWeight: '800' }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: S.xl }}>
        <Field
          label="¿Qué pasó?"
          value={description}
          onChangeText={setDescription}
          placeholder="Describe el hecho, personas involucradas y acciones tomadas"
          multiline
        />
      </View>

      <Text style={[T.tiny, { color: C.muted, marginTop: S.xl, marginBottom: S.sm }]}>PUNTO DE LA RUTA</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {checkpoints.slice(0, 6).map((c) => {
          const active = cp === c.id;
          return (
            <Pressable
              key={c.id}
              onPress={() => setCp(c.id)}
              style={{
                paddingHorizontal: 9, paddingVertical: 6, borderRadius: R.pill,
                backgroundColor: active ? C.primaryGlow : C.surface,
                borderWidth: 1, borderColor: active ? C.primaryLine : C.line,
              }}
            >
              <Text style={{ color: active ? C.primary : C.muted, fontSize: 10, fontWeight: '800' }}>{c.code}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[T.tiny, { color: C.muted, marginTop: S.xl, marginBottom: S.sm }]}>EVIDENCIA</Text>
      {photo ? (
        <View style={{ borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.primaryLine }}>
          {photo === 'demo' ? (
            <View style={{ height: 130, backgroundColor: '#0A1A2E', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
              <Ionicons name="image" size={24} color={C.primary} />
              <Text style={{ color: C.muted, fontSize: 10.5, fontWeight: '700' }}>evidencia_incidente.jpg</Text>
            </View>
          ) : (
            <Image source={{ uri: photo }} style={{ width: '100%', height: 150 }} resizeMode="cover" />
          )}
        </View>
      ) : (
        <Pressable
          onPress={takePhoto}
          style={{
            height: 92, borderRadius: R.lg, borderWidth: 1.4, borderStyle: 'dashed',
            borderColor: C.primaryLine, backgroundColor: C.surfaceSoft,
            alignItems: 'center', justifyContent: 'center', gap: 5,
          }}
        >
          <Ionicons name="camera" size={20} color={C.primary} />
          <Text style={{ color: C.primary, fontSize: 11, fontWeight: '800' }}>Adjuntar foto</Text>
        </Pressable>
      )}

      <Card tone="warn" style={{ marginTop: S.lg, paddingVertical: 11 }}>
        <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
          <Ionicons name="notifications" size={15} color={C.warn} />
          <Text style={{ color: C.warn, fontSize: 11, fontWeight: '700', flex: 1 }}>
            {severity === 'critica' ? 'Severidad crítica: alerta inmediata a supervisor y jefe de planta' : 'Se avisa al supervisor de turno'}
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: S.lg }}>
        <Btn
          label="Enviar reporte"
          icon="send"
          onPress={submit}
          disabled={!description.trim()}
          variant={severity === 'critica' ? 'danger' : 'primary'}
        />
      </View>
    </Screen>
  );
}
