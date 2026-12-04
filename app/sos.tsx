import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Ring } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { Fix, currentFix } from '../src/lib/geo';
import { time } from '../src/lib/format';
import { C, R, S, T } from '../src/theme';

const TOTAL = 10;

/**
 * Botón SOS.
 *
 * Al terminar la cuenta regresiva se registra un evento real en
 * `sos_events` (por la cola offline) con la ubicación del dispositivo. No se
 * anuncia que el supervisor fue notificado: eso depende del push, que todavía
 * no está conectado.
 */
export default function Sos() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, site, state, sendSos, pending } = useApp();
  const [left, setLeft] = useState(TOTAL);
  const [sent, setSent] = useState(false);
  const [fix, setFix] = useState<Fix | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const fired = useRef(false);

  useEffect(() => {
    currentFix().then((f) => setFix(f)).catch(() => setFix(null));
  }, []);

  const fire = () => {
    if (fired.current) return;
    fired.current = true;
    sendSos({
      lat: fix?.lat,
      lng: fix?.lng,
      location: fix ? `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}` : undefined,
    });
    setSent(true);
  };

  useEffect(() => {
    timer.current = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          if (timer.current) clearInterval(timer.current);
          fire();
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancel = () => {
    if (timer.current) clearInterval(timer.current);
    router.back();
  };

  const lastScan = [...state.round.scans].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))[0];
  const lastPoint = lastScan ? state.checkpoints.find((c) => c.id === lastScan.checkpointId) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: sent ? '#1A0708' : '#12040A', paddingTop: insets.top + 12 }}>
      <View
        style={{
          position: 'absolute', top: -120, alignSelf: 'center', width: 380, height: 380, borderRadius: 190,
          backgroundColor: 'rgba(240,68,56,0.16)',
        }}
      />

      <View style={{ paddingHorizontal: S.xl, flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(240,68,56,0.18)',
              paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.pill,
              borderWidth: 1, borderColor: 'rgba(240,68,56,0.4)',
            }}
          >
            <Ionicons name="warning" size={11} color={C.danger} />
            <Text style={{ color: C.danger, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 }}>
              ALERTA DE AUXILIO
            </Text>
          </View>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => router.back()}>
            <Ionicons name="close" size={22} color={C.muted} />
          </Pressable>
        </View>

        <View style={{ alignItems: 'center', marginTop: 46 }}>
          <Ring progress={sent ? 1 : left / TOTAL} size={210} stroke={10} color={C.danger} track="#2A0D12">
            <Ionicons name={sent ? 'checkmark-circle' : 'hand-left'} size={38} color={C.danger} />
            <Text style={{ color: C.text, fontSize: sent ? 26 : 46, fontWeight: '800', letterSpacing: -1, marginTop: 4 }}>
              {sent ? 'REGISTRADA' : left}
            </Text>
            <Text style={{ color: C.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }}>
              {sent ? 'EVENTO SOS' : 'SEGUNDOS'}
            </Text>
          </Ring>

          <Text style={[T.h2, { marginTop: 28, textAlign: 'center' }]}>
            {sent ? 'Alerta registrada' : 'Enviando alerta de auxilio'}
          </Text>
          <Text style={{ color: C.muted, fontSize: 12.5, fontWeight: '600', textAlign: 'center', marginTop: 6, lineHeight: 19 }}>
            {sent
              ? pending
                ? 'El evento se guardó con tu ubicación y está en la cola: se sube al servidor en cuanto haya señal.'
                : 'El evento se guardó con tu ubicación y ya está en el servidor.'
              : 'Tu ubicación y el último punto verificado se registran en la alerta. Cancela si fue un error.'}
          </Text>
        </View>

        <View style={{ marginTop: 30, gap: 10 }}>
          <InfoRow icon="person" label="Guardia" value={session ? `${session.name} · ${session.employeeNo}` : 'Sin sesión'} />
          <InfoRow icon="business" label="Sitio" value={`${site.name} · ${site.code}`} />
          <InfoRow
            icon="location"
            label="Ubicación"
            value={fix ? `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)} ±${fix.accuracy} m` : 'Sin GPS disponible'}
          />
          <InfoRow
            icon="shield-checkmark"
            label="Último punto"
            value={lastScan ? `${lastPoint?.code ?? lastScan.checkpointId} ${lastPoint?.name ?? ''} · ${time(lastScan.scannedAt)}` : 'Sin verificaciones en esta ronda'}
          />
        </View>

        <View style={{ marginTop: 'auto', paddingBottom: insets.bottom + 20, gap: 9 }}>
          {sent ? (
            <Btn label="Entendido" icon="checkmark" onPress={() => router.back()} />
          ) : (
            <>
              <Btn label="Cancelar alerta" icon="close-circle-outline" variant="ghost" onPress={cancel} />
              <Text style={{ color: C.mutedSoft, fontSize: 10.5, textAlign: 'center', fontWeight: '600' }}>
                Si no cancelas, la alerta se registra automáticamente
              </Text>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.03)',
        borderWidth: 1, borderColor: 'rgba(240,68,56,0.18)', borderRadius: R.md, paddingVertical: 11, paddingHorizontal: 13,
      }}
    >
      <Ionicons name={icon} size={14} color={C.danger} />
      <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '700', width: 74 }}>{label.toUpperCase()}</Text>
      <Text style={{ color: C.silver, fontSize: 11.5, fontWeight: '700', flex: 1 }} numberOfLines={1}>{value}</Text>
    </View>
  );
}
