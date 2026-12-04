import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Btn, Card, Chip, Field, Header, Screen } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { qrCode } from '../src/components/Qr';
import { C, R, S, T } from '../src/theme';

export default function Escanear() {
  const router = useRouter();
  const { checkpoints, state } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [scanned, setScanned] = useState(false);

  const canUseCamera = Platform.OS !== 'web' && permission?.granted;

  useEffect(() => {
    if (Platform.OS !== 'web' && permission && !permission.granted && permission.canAskAgain) {
      requestPermission().catch(() => undefined);
    }
  }, [permission, requestPermission]);

  const nextPending = checkpoints.find((c) => !state.round.scans.some((s) => s.checkpointId === c.id)) ?? checkpoints[0];

  const go = (value: string) => {
    // Acepta el QR de Rondex (RONDEXX:CP-01) y también el código a mano.
    const clean = qrCode(value);
    const cp = checkpoints.find((c) => c.code.toUpperCase() === clean || c.id === clean.toLowerCase());
    if (!cp) {
      setError(`El código ${clean || '—'} no pertenece a esta ruta`);
      return;
    }
    setError('');
    setScanned(true);
    router.replace(`/punto/${cp.id}`);
  };

  return (
    <Screen scroll={false}>
      <Header back kicker="Verificación" title="Escanear punto" subtitle="QR o NFC del punto de control" />

      <View
        style={{
          flex: 1, borderRadius: R.xl, overflow: 'hidden', backgroundColor: '#02060F',
          borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center',
        }}
      >
        {canUseCamera ? (
          <CameraView
            style={{ position: 'absolute', inset: 0 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (!scanned) go(data);
            }}
          />
        ) : (
          <View style={{ position: 'absolute', inset: 0, backgroundColor: '#061020' }}>
            <View style={{ flex: 1, opacity: 0.5 }}>
              {Array.from({ length: 9 }).map((_, i) => (
                <View key={i} style={{ flex: 1, borderBottomWidth: 1, borderColor: 'rgba(56,189,248,0.06)' }} />
              ))}
            </View>
          </View>
        )}

        {/* Marco del visor */}
        <View style={{ width: 208, height: 208, alignItems: 'center', justifyContent: 'center' }}>
          {[
            { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 18 },
            { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 18 },
            { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 18 },
            { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 18 },
          ].map((st, i) => (
            <View
              key={i}
              style={[{ position: 'absolute', width: 46, height: 46, borderColor: C.primary }, st as never]}
            />
          ))}
          <Ionicons name="qr-code-outline" size={64} color="rgba(56,189,248,0.35)" />
        </View>

        <Text style={{ color: C.silver, fontSize: 12.5, fontWeight: '700', marginTop: 22 }}>
          Apunta al código del punto
        </Text>
        <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600', marginTop: 3 }}>
          {canUseCamera ? 'Detección automática activa' : 'Cámara no disponible en esta vista · usa el código'}
        </Text>

        <View style={{ position: 'absolute', top: 14, left: 14 }}>
          <Chip label="SE GUARDA EN EL EQUIPO SI NO HAY SEÑAL" tone="warn" icon="cloud-offline" />
        </View>
      </View>

      <View style={{ marginTop: S.lg, gap: 10 }}>
        <Field
          label="Código del punto"
          value={code}
          onChangeText={setCode}
          placeholder={nextPending.code}
          icon="keypad-outline"
        />
        {error ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Ionicons name="alert-circle" size={13} color={C.danger} />
            <Text style={{ color: C.danger, fontSize: 11, fontWeight: '700' }}>{error}</Text>
          </View>
        ) : null}
        <Btn label="Validar código" icon="checkmark-circle-outline" onPress={() => go(code)} small />
        <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600', textAlign: 'center' }}>
          El código se valida contra los {checkpoints.length} puntos del catálogo. Sin código válido no se registra la verificación.
        </Text>
      </View>
    </Screen>
  );
}
