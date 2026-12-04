import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Field, Logo } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { HOME_BY_ROLE } from '../src/lib/auth';
import { isBackendConfigured } from '../src/lib/supabase';
import { useBreakpoint } from '../src/lib/layout';
import { C, R, S, T } from '../src/theme';

type Mode = 'admin' | 'guardia';

const PUNTOS = [
  { icon: 'qr-code-outline', text: 'Verificación por QR, NFC o GPS con hora del servidor' },
  { icon: 'cloud-offline-outline', text: 'Modo sin señal con cola local y sincronización automática' },
  { icon: 'warning-outline', text: 'Incidentes con evidencia y seguimiento hasta el cierre' },
  { icon: 'document-text-outline', text: 'Reporte de turno en PDF listo para el jefe de planta' },
] as const;

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { wide } = useBreakpoint();
  const { login, site } = useApp();
  const [mode, setMode] = useState<Mode>('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [employeeNo, setEmployeeNo] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    const identifier = mode === 'admin' ? email : employeeNo;
    const secret = mode === 'admin' ? password : pin;
    const res = await login(identifier, secret);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'No se pudo iniciar sesión');
      return;
    }
    if (res.offline) {
      setNotice('Entraste sin validar contra el servidor: la captura se guarda y se envía cuando haya sesión con red.');
    }
    router.replace(HOME_BY_ROLE[res.role ?? 'guardia'] as never);
  };

  const form = (
    <>
      <View
        style={{
          flexDirection: 'row', backgroundColor: C.surface, borderRadius: R.md,
          borderWidth: 1, borderColor: C.line, padding: 4, marginBottom: 18,
        }}
      >
        {([
          { key: 'admin', label: 'Administrador', icon: 'shield-checkmark' },
          { key: 'guardia', label: 'Guardia', icon: 'id-card' },
        ] as { key: Mode; label: string; icon: keyof typeof Ionicons.glyphMap }[]).map((m) => {
          const active = mode === m.key;
          return (
            <Pressable
              key={m.key}
              onPress={() => { setMode(m.key); setError(''); }}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                paddingVertical: 9, borderRadius: R.sm,
                backgroundColor: active ? C.primaryGlow : 'transparent',
                borderWidth: 1, borderColor: active ? C.primaryLine : 'transparent',
              }}
            >
              <Ionicons name={m.icon} size={13} color={active ? C.primary : C.muted} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? C.primary : C.muted }}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 13 }}>
        <View style={{ gap: 5 }}>
          <Text style={[T.tiny, { color: C.primary }]}>
            {mode === 'admin' ? 'ACCESO ADMINISTRATIVO' : 'ACCESO DE GUARDIA'}
          </Text>
          <Text style={T.h2}>
            {mode === 'admin' ? 'Entra con tu correo' : 'Identifícate para iniciar turno'}
          </Text>
          <Text style={[T.small, { color: C.muted }]}>{site.name} · {site.code}</Text>
        </View>

        {mode === 'admin' ? (
          <>
            <Field
              label="Correo"
              value={email}
              onChangeText={setEmail}
              placeholder="tu.correo@empresa.mx"
              icon="mail-outline"
            />
            <Field
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secure
              icon="lock-closed-outline"
            />
          </>
        ) : (
          <>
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
          </>
        )}

        {error ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Ionicons name="alert-circle" size={14} color={C.danger} />
            <Text style={{ color: C.danger, fontSize: 12, fontWeight: '700' }}>{error}</Text>
          </View>
        ) : null}

        {notice ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Ionicons name="cloud-offline-outline" size={14} color={C.warn} />
            <Text style={{ color: C.warn, fontSize: 12, fontWeight: '700', flex: 1 }}>{notice}</Text>
          </View>
        ) : null}

        <Btn
          label={busy ? 'Validando…' : mode === 'admin' ? 'Entrar como administrador' : 'Entrar a turno'}
          icon={mode === 'admin' ? 'log-in-outline' : 'shield-checkmark-outline'}
          onPress={submit}
          loading={busy}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
          <Ionicons
            name={isBackendConfigured ? 'cloud-done-outline' : 'cloud-offline-outline'}
            size={12}
            color={isBackendConfigured ? C.success : C.mutedSoft}
          />
          <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '700' }}>
            {isBackendConfigured ? 'Validación con Supabase Auth' : 'Validación local cifrada (modo sin servidor)'}
          </Text>
        </View>
      </View>

      <View
        style={{
          marginTop: 22, padding: 12, borderRadius: R.md, borderWidth: 1,
          borderColor: C.line, backgroundColor: C.surface, flexDirection: 'row', gap: 9,
        }}
      >
        <Ionicons name="information-circle-outline" size={16} color={C.primary} style={{ marginTop: 1 }} />
        <Text style={{ flex: 1, color: C.muted, fontSize: 11.5, lineHeight: 17, fontWeight: '600' }}>
          {mode === 'admin'
            ? 'El administrador ve el panel de la planta, los incidentes y los reportes de todos los turnos.'
            : 'Modo demostración: empleado 1187, PIN 1187. El turno abre con los datos de la planta.'}
        </Text>
      </View>
    </>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, flexDirection: 'row' }}>
        <View style={styles.brandPanel}>
          <View
            style={{
              position: 'absolute', bottom: -160, left: -120, width: 460, height: 460,
              borderRadius: 230, backgroundColor: 'rgba(56,189,248,0.07)',
            }}
          />
          <Logo width={230} />
          <Text style={{ color: C.text, fontSize: 30, fontWeight: '800', letterSpacing: -1, marginTop: 26, maxWidth: 420 }}>
            Cada ronda bajo control.
          </Text>
          <Text style={{ color: C.muted, fontSize: 13.5, lineHeight: 21, fontWeight: '600', marginTop: 10, maxWidth: 420 }}>
            Recorridos de seguridad de la planta: verificación en sitio, evidencia y el reporte del
            turno listo para el jefe de planta.
          </Text>

          <View style={{ marginTop: 30, gap: 13, maxWidth: 430 }}>
            {PUNTOS.map((p) => (
              <View key={p.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                <View style={styles.bullet}>
                  <Ionicons name={p.icon} size={14} color={C.primary} />
                </View>
                <Text style={{ color: C.silver, fontSize: 12.5, fontWeight: '600', flex: 1 }}>{p.text}</Text>
              </View>
            ))}
          </View>

          <View style={{ flex: 1 }} />
          <Text style={[T.tiny, { color: C.mutedSoft }]}>
            {site.name.toUpperCase()} · {site.code} · RONDEX 1.0.0
          </Text>
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
          <Card glow style={{ width: '100%', maxWidth: 420, padding: 26 }}>{form}</Card>
          <Text style={{ color: C.line, fontSize: 10, fontWeight: '600', marginTop: 16 }}>
            Sitio de PC · rondex-8ud.pages.dev
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View
        style={{
          position: 'absolute', top: -140, alignSelf: 'center', width: 420, height: 420,
          borderRadius: 210, backgroundColor: 'rgba(56,189,248,0.10)',
        }}
      />
      <View style={{ flex: 1, paddingHorizontal: S.xl, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', marginBottom: 26 }}>
          <Logo width={216} />
        </View>
        {form}
      </View>

      <View style={{ alignItems: 'center', paddingBottom: insets.bottom + 16, gap: 4 }}>
        <Text style={[T.tiny, { color: C.mutedSoft }]}>CADA RONDA BAJO CONTROL</Text>
        <Text style={{ color: C.line, fontSize: 10, fontWeight: '600' }}>Rondex 1.0.0</Text>
      </View>
    </View>
  );
}

const styles = {
  brandPanel: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#071022',
    borderRightWidth: 1,
    borderRightColor: C.lineSoft,
    padding: 46,
    justifyContent: 'flex-start',
  } as const,
  bullet: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: C.primaryGlow,
    borderWidth: 1,
    borderColor: C.primaryLine,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
};
