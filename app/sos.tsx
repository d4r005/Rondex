import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Ring } from '../src/components/ui';
import { useApp } from '../src/lib/store';
import { C, R, S, T } from '../src/theme';

const TOTAL = 10;

export default function Sos() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, site } = useApp();
  const [left, setLeft] = useState(TOTAL);
  const [sent, setSent] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timer.current = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          if (timer.current) clearInterval(timer.current);
          setSent(true);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const cancel = () => {
    if (timer.current) clearInterval(timer.current);
    router.back();
  };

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
            <Text style={{ color: C.text, fontSize: 46, fontWeight: '800', letterSpacing: -2, marginTop: 4 }}>
              {sent ? 'ENVIADO' : left}
            </Text>
            <Text style={{ color: C.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }}>
              {sent ? 'SUPERVISOR NOTIFICADO' : 'SEGUNDOS'}
            </Text>
          </Ring>

          <Text style={[T.h2, { marginTop: 28, textAlign: 'center' }]}>
            {sent ? 'Alerta enviada a vigilancia' : 'Enviando alerta de auxilio'}
          </Text>
          <Text style={{ color: C.muted, fontSize: 12.5, fontWeight: '600', textAlign: 'center', marginTop: 6, lineHeight: 19 }}>
            {sent
              ? 'Se compartió tu ubicación con el supervisor de turno y con la caseta principal.'
              : 'Tu ubicación y el último punto verificado se envían al supervisor. Cancela si fue un error.'}
          </Text>
        </View>

        <View style={{ marginTop: 30, gap: 10 }}>
          <InfoRow icon="person" label="Guardia" value={`${session?.name ?? 'Miguel Ángel Ruiz'} · ${session?.employeeNo ?? '1187'}`} />
          <InfoRow icon="business" label="Sitio" value={`${site.name} · ${site.code}`} />
          <InfoRow icon="location" label="Ubicación" value="Patio de maniobras · 19.48, -99.21" />
          <InfoRow icon="shield-checkmark" label="Último punto" value="CP-08 Subestación eléctrica · 09:46" />
        </View>

        <View style={{ marginTop: 'auto', paddingBottom: insets.bottom + 20, gap: 9 }}>
          {sent ? (
            <Btn label="Entendido" icon="checkmark" onPress={() => router.back()} />
          ) : (
            <>
              <Btn label="Cancelar alerta" icon="close-circle-outline" variant="ghost" onPress={cancel} />
              <Text style={{ color: C.mutedSoft, fontSize: 10.5, textAlign: 'center', fontWeight: '600' }}>
                Si no cancelas, la alerta se envía automáticamente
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
