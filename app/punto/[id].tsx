import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Btn, Card, Chip, Divider, Field, Header, Screen } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { currentFix, distanceM } from '../../src/lib/geo';
import { time } from '../../src/lib/format';
import { C, R, S, T } from '../../src/theme';

export default function Punto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { checkpoints, state, scanCheckpoint, session } = useApp();
  const cp = checkpoints.find((c) => c.id === id) ?? checkpoints[0];
  const existing = state.round.scans.find((s) => s.checkpointId === cp.id);

  const [checked, setChecked] = useState<Record<string, boolean>>(existing?.checklist ?? {});
  const [note, setNote] = useState(existing?.note ?? '');
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo);
  // `null` = no hubo posición real. No se rellena una distancia inventada.
  const [gps, setGps] = useState<{ dist?: number; acc?: number } | null>(null);

  useEffect(() => {
    let alive = true;
    currentFix()
      .then((fix) => {
        if (!alive) return;
        if (!fix) {
          setGps(null);
          return;
        }
        const hasCoords = typeof cp.lat === 'number' && typeof cp.lng === 'number';
        setGps({
          dist: hasCoords ? distanceM(fix, { lat: cp.lat as number, lng: cp.lng as number }) : undefined,
          acc: fix.accuracy,
        });
      })
      .catch(() => {
        if (alive) setGps(null);
      });
    return () => {
      alive = false;
    };
  }, [cp.id, cp.lat, cp.lng]);

  // Solo se marca "en sitio" cuando hay coordenadas del punto y una distancia real.
  const radius = cp.radiusM ?? 25;
  const inSite = typeof gps?.dist === 'number' ? gps.dist <= radius : false;

  const allChecked = useMemo(
    () => cp.checklist.every((it) => checked[it.id]),
    [checked, cp.checklist],
  );

  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
      const res = await ImagePicker.launchCameraAsync({ quality: 0.5 });
      if (!res.canceled && res.assets?.[0]?.uri) setPhoto(res.assets[0].uri);
    } catch {
      // Sin cámara o permiso: se queda sin evidencia; no se simula una foto.
    }
  };

  const register = () => {
    scanCheckpoint(cp.id, {
      method: cp.method,
      gpsOk: inSite,
      distanceM: typeof gps?.dist === 'number' ? gps.dist : undefined,
      photo,
      note: note.trim() || undefined,
      checklist: checked,
      guardId: session?.id,
    });
    router.back();
  };

  const canSubmit = allChecked && (!cp.requiresPhoto || Boolean(photo));

  return (
    <Screen>
      <Header
        back
        kicker={cp.code}
        title={cp.name}
        subtitle={`${cp.zone} · método ${cp.method.toUpperCase()}`}
        right={<Chip label={cp.risk === 3 ? 'riesgo alto' : cp.risk === 2 ? 'riesgo medio' : 'riesgo bajo'} tone={cp.risk === 3 ? 'danger' : cp.risk === 2 ? 'warn' : 'success'} />}
      />

      <Card glow>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 46, height: 46, borderRadius: 14, backgroundColor: C.primaryGlow,
              borderWidth: 1, borderColor: C.primaryLine, alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Ionicons name={cp.method === 'qr' ? 'qr-code' : cp.method === 'nfc' ? 'radio' : 'navigate'} size={21} color={C.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[T.tiny, { color: C.mutedSoft }]}>VERIFICACIÓN DE PUNTO</Text>
            <Text style={{ color: C.text, fontSize: 14, fontWeight: '700' }}>
              {existing ? `Ya verificado a las ${time(existing.scannedAt)}` : 'Sin verificar en esta ronda'}
            </Text>
            <Text style={{ color: C.muted, fontSize: 11, fontWeight: '600' }}>
              Hora del servidor y GPS se sellan al registrar
            </Text>
          </View>
        </View>

        <Divider style={{ marginVertical: 13 }} />

        <View style={{ flexDirection: 'row', gap: 9 }}>
          <MiniStat
            icon="navigate-outline"
            label="Distancia"
            value={gps ? (typeof gps.dist === 'number' ? `${gps.dist} m` : 'sin coordenadas') : 'sin GPS'}
            ok={inSite}
          />
          <MiniStat icon="locate-outline" label="Precisión" value={gps ? `±${gps.acc} m` : '—'} ok={Boolean(gps)} />
          <MiniStat icon="shield-checkmark-outline" label="En sitio" value={inSite ? 'Sí' : 'No'} ok={inSite} />
        </View>
      </Card>

      <Text style={[T.tiny, { color: C.muted, marginTop: S.xl, marginBottom: S.sm }]}>
        CHECKLIST DEL PUNTO
      </Text>
      <Card style={{ paddingVertical: 2 }}>
        {cp.checklist.map((it, i) => {
          const on = Boolean(checked[it.id]);
          return (
            <View key={it.id}>
              {i > 0 ? <Divider /> : null}
              <Pressable
                onPress={() => setChecked((p) => ({ ...p, [it.id]: !p[it.id] }))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 12, paddingHorizontal: 14 }}
              >
                <View
                  style={{
                    width: 21, height: 21, borderRadius: 7, borderWidth: 1.5,
                    borderColor: on ? C.success : C.line, backgroundColor: on ? C.successSoft : 'transparent',
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  {on ? <Ionicons name="checkmark" size={13} color={C.success} /> : null}
                </View>
                <Text style={{ color: on ? C.muted : C.silver, fontSize: 12.5, fontWeight: '600', flex: 1 }}>
                  {it.label}
                </Text>
                {it.critical ? <Chip label="crítico" tone="danger" /> : null}
              </Pressable>
            </View>
          );
        })}
      </Card>

      <Text style={[T.tiny, { color: C.muted, marginTop: S.xl, marginBottom: S.sm }]}>
        EVIDENCIA{cp.requiresPhoto ? ' · FOTO OBLIGATORIA' : ' · OPCIONAL'}
      </Text>
      {photo ? (
        <View style={{ borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.primaryLine }}>
          <Image source={{ uri: photo }} style={{ width: '100%', height: 170 }} resizeMode="cover" />
          <Pressable
            onPress={() => setPhoto(undefined)}
            style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(5,11,24,0.85)', padding: 6, borderRadius: 9 }}
          >
            <Ionicons name="close" size={14} color={C.silver} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={takePhoto}
          style={{
            height: 104, borderRadius: R.lg, borderWidth: 1.4, borderStyle: 'dashed',
            borderColor: C.primaryLine, backgroundColor: C.surfaceSoft,
            alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
        >
          <Ionicons name="camera" size={22} color={C.primary} />
          <Text style={{ color: C.primary, fontSize: 11.5, fontWeight: '800' }}>Tomar foto del punto</Text>
        </Pressable>
      )}

      <View style={{ marginTop: S.lg }}>
        <Field label="Nota del guardia" value={note} onChangeText={setNote} placeholder="Observaciones opcionales" multiline />
      </View>

      <View style={{ marginTop: S.lg, gap: 8 }}>
        <Btn
          label={existing ? 'Actualizar verificación' : 'Registrar verificación'}
          icon="shield-checkmark-outline"
          onPress={register}
          disabled={!canSubmit}
        />
        {!canSubmit ? (
          <Text style={{ color: C.mutedSoft, fontSize: 10.5, textAlign: 'center', fontWeight: '600' }}>
            Completa el checklist{cp.requiresPhoto && !photo ? ' y la foto' : ''} para registrar
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

function MiniStat({
  icon, label, value, ok,
}: {
  icon: keyof typeof Ionicons.glyphMap; label: string; value: string; ok: boolean;
}) {
  return (
    <View
      style={{
        flex: 1, backgroundColor: C.surfaceAlt, borderRadius: R.sm, paddingVertical: 9,
        paddingHorizontal: 9, gap: 3,
      }}
    >
      <Ionicons name={icon} size={13} color={ok ? C.success : C.warn} />
      <Text style={{ color: C.text, fontSize: 13, fontWeight: '800', marginTop: 2 }}>{value}</Text>
      <Text style={{ color: C.mutedSoft, fontSize: 9, fontWeight: '700' }}>{label.toUpperCase()}</Text>
    </View>
  );
}
