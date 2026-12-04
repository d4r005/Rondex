import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Field, Logo } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { C, R, S, T } from '../src/theme';

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login, site } = useApp();
  const [employeeNo, setEmployeeNo] = useState('1187');
  const [pin, setPin] = useState('1187');
  const [error, setError] = useState('');

  const submit = () => {
    const res = login(employeeNo, pin);
    if (!res.ok) {
      setError(res.error ?? 'No se pudo iniciar sesión');
      return;
    }
    setError('');
    router.replace('/(tabs)');
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View
        style={{
          position: 'absolute', top: -140, alignSelf: 'center', width: 420, height: 420,
          borderRadius: 210, backgroundColor: 'rgba(56,189,248,0.10)',
        }}
      />
      <View style={{ flex: 1, paddingHorizontal: S.xl, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', marginBottom: 34 }}>
          <Logo width={232} />
        </View>

        <View style={{ gap: 14 }}>
          <View style={{ gap: 6, marginBottom: 4 }}>
            <Text style={[T.tiny, { color: C.primary }]}>ACCESO DE GUARDIA</Text>
            <Text style={T.h2}>Identifícate para iniciar turno</Text>
            <Text style={[T.small, { color: C.muted }]}>
              {site.name} · {site.code}
            </Text>
          </View>

          <Field
            label="Número de empleado"
            value={employeeNo}
            onChangeText={setEmployeeNo}
            placeholder="1187"
            keyboardType="number-pad"
            icon="id-card-outline"
          />
          <Field
            label="PIN"
            value={pin}
            onChangeText={setPin}
            placeholder="••••"
            secure
            keyboardType="number-pad"
            icon="lock-closed-outline"
          />

          {error ? (
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Ionicons name="alert-circle" size={14} color={C.danger} />
              <Text style={{ color: C.danger, fontSize: 12, fontWeight: '700' }}>{error}</Text>
            </View>
          ) : null}

          <Btn label="Entrar a turno" icon="log-in-outline" onPress={submit} />

          <Pressable style={{ alignItems: 'center', paddingTop: 4 }}>
            <Text style={[T.small, { color: C.mutedSoft }]}>¿Olvidaste tu PIN? Avisa al supervisor</Text>
          </Pressable>
        </View>

        <View
          style={{
            marginTop: 30, padding: 13, borderRadius: R.md, borderWidth: 1,
            borderColor: C.line, backgroundColor: C.surface, flexDirection: 'row', gap: 9,
          }}
        >
          <Ionicons name="information-circle-outline" size={16} color={C.primary} style={{ marginTop: 1 }} />
          <Text style={{ flex: 1, color: C.muted, fontSize: 11.5, lineHeight: 17, fontWeight: '600' }}>
            Modo demostración: empleado 1187 y PIN 1187. El turno abre con datos de la planta.
          </Text>
        </View>
      </View>

      <View style={{ alignItems: 'center', paddingBottom: insets.bottom + 18, gap: 4 }}>
        <Text style={[T.tiny, { color: C.mutedSoft }]}>CADA RONDA BAJO CONTROL</Text>
        <Text style={{ color: C.line, fontSize: 10, fontWeight: '600' }}>Rondex 1.0.0</Text>
      </View>
    </View>
  );
}
