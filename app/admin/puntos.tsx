import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Empty, Field, Header, Screen, SectionTitle } from '../../src/components/ui';
import { PlantMap } from '../../src/components/PlantMap';
import { useApp } from '../../src/lib/store';
import {
  AdminCheckpoint, createCheckpoint, deleteCheckpoint, listCheckpointsAdmin, moveCheckpoint, restoreCheckpoint, updateCheckpoint,
} from '../../src/lib/checkpoints';
import { CheckMethod, Checkpoint } from '../../src/lib/types';
import { C, R, S, T } from '../../src/theme';

const METHODS: { key: CheckMethod; label: string }[] = [
  { key: 'qr', label: 'QR' },
  { key: 'nfc', label: 'NFC' },
  { key: 'gps', label: 'GPS' },
];

const RISKS: { key: 1 | 2 | 3; label: string }[] = [
  { key: 1, label: 'Bajo' },
  { key: 2, label: 'Medio' },
  { key: 3, label: 'Alto' },
];

const riskLabel = (risk: number) => RISKS.find((r) => r.key === risk)?.label ?? 'Medio';

/**
 * Puntos que se revisan en la ronda.
 *
 * Lo que se edita aquí es lo que el guardia recorre: se guarda en `checkpoints`
 * y en `route_checkpoints`, en el mismo orden. Los puntos con historial no se
 * borran, se desactivan.
 */
export default function Puntos() {
  const { session, site, refresh } = useApp();
  const router = useRouter();
  const isAdmin = session?.role === 'admin';

  const [points, setPoints] = useState<AdminCheckpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [zone, setZone] = useState('');
  const [method, setMethod] = useState<CheckMethod>('qr');
  const [risk, setRisk] = useState<1 | 2 | 3>(2);
  const [radius, setRadius] = useState('25');
  const [checklist, setChecklist] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [photo, setPhoto] = useState(false);
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await listCheckpointsAdmin(site.id);
    setLoading(false);
    if (res.ok) {
      setPoints(res.data);
      setError('');
    } else {
      setError(res.error);
    }
  }, [isAdmin, site.id]);

  useEffect(() => {
    load();
  }, [load]);

  const reset = () => {
    setEditing(null);
    setOpen(false);
    setCode('');
    setName('');
    setZone('');
    setMethod('qr');
    setRisk(2);
    setRadius('25');
    setChecklist('');
    setLat('');
    setLng('');
    setPhoto(false);
    setPosX(50);
    setPosY(50);
  };

  const startEdit = (point: AdminCheckpoint) => {
    setEditing(point.id);
    setOpen(true);
    setCode(point.code);
    setName(point.name);
    setZone(point.zone);
    setMethod(point.method);
    setRisk(point.risk);
    setRadius(String(point.radiusM ?? 25));
    setChecklist(point.checklist.map((c) => c.label).join('\n'));
    setLat(typeof point.lat === 'number' ? String(point.lat) : '');
    setLng(typeof point.lng === 'number' ? String(point.lng) : '');
    setPhoto(point.requiresPhoto);
    setPosX(point.x ?? 50);
    setPosY(point.y ?? 50);
  };

  const save = async () => {
    if (!code.trim() || !name.trim()) {
      setError('El punto necesita código y nombre');
      return;
    }
    const input = {
      code: code.trim(),
      name: name.trim(),
      zone: zone.trim(),
      method,
      risk,
      radiusM: Number(radius) > 0 ? Number(radius) : 25,
      requiresPhoto: photo,
      checklist: checklist.split('\n').map((l) => l.trim()).filter(Boolean),
      lat: lat.trim() ? Number(lat) : null,
      lng: lng.trim() ? Number(lng) : null,
      x: posX,
      y: posY,
    };

    setBusy(true);
    setError('');
    setNotice('');
    const previous = points.find((p) => p.id === editing);
    const res = editing
      ? await updateCheckpoint(site.id, editing, input, previous?.checklist ?? [])
      : await createCheckpoint(site.id, input);
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice(editing ? 'Punto actualizado.' : 'Punto agregado a la ronda.');
    reset();
    await load();
    refresh().catch(() => undefined);
  };

  const remove = async (point: AdminCheckpoint) => {
    setConfirmId(null);
    setBusy(true);
    const res = await deleteCheckpoint(site.id, point.id);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice(
      res.data.mode === 'deleted'
        ? `${point.code} se eliminó de la ronda.`
        : `${point.code} ya tiene verificaciones: se desactivó en vez de borrarse.`,
    );
    await load();
    refresh().catch(() => undefined);
  };

  const move = async (point: AdminCheckpoint, dir: -1 | 1) => {
    setBusy(true);
    await moveCheckpoint(site.id, points, point.id, dir);
    setBusy(false);
    await load();
    refresh().catch(() => undefined);
  };

  const restore = async (point: AdminCheckpoint) => {
    setBusy(true);
    await restoreCheckpoint(site.id, point.id);
    setBusy(false);
    setNotice(`${point.code} volvió a la ronda.`);
    await load();
    refresh().catch(() => undefined);
  };

  if (!isAdmin) {
    return (
      <Screen>
        <Header back kicker="Administración" title="Puntos de la ronda" subtitle="Solo el administrador" />
        <Card>
          <Empty icon="lock-closed-outline" text="Esta pantalla es solo para el administrador del sitio." />
        </Card>
      </Screen>
    );
  }

  const activos = points.filter((p) => p.active).length;

  return (
    <Screen>
      <Header
        back
        kicker="Administración"
        title="Puntos de la ronda"
        subtitle="Qué revisa el guardia y en qué orden"
        right={<Chip label={`${activos} activos`} tone="primary" />}
      />

      {error ? (
        <Card tone="danger" style={{ marginBottom: S.md, paddingVertical: 11 }}>
          <Text style={{ color: C.danger, fontSize: 11.5, fontWeight: '700' }}>{error}</Text>
        </Card>
      ) : null}
      {notice ? (
        <Card tone="success" style={{ marginBottom: S.md, paddingVertical: 11 }}>
          <Text style={{ color: C.success, fontSize: 11.5, fontWeight: '700' }}>{notice}</Text>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 9 }}>
        <View style={{ flex: 1 }}>
          <Btn
            label={open ? 'Cerrar formulario' : 'Agregar punto'}
            icon={open ? 'close' : 'add'}
            variant={open ? 'ghost' : 'primary'}
            onPress={() => {
              if (open) reset();
              else {
                reset();
                setOpen(true);
              }
            }}
            small
          />
        </View>
        <View style={{ flex: 1 }}>
          <Btn label="Generar QRs" icon="qr-code-outline" variant="ghost" onPress={() => router.push('/admin/qr' as never)} small />
        </View>
      </View>

      {open ? (
        <Card style={{ marginTop: S.md, gap: 11 }}>
          <Text style={[T.tiny, { color: C.primary }]}>{editing ? 'EDITAR PUNTO' : 'NUEVO PUNTO'}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ width: 110 }}>
              <Field label="Código" value={code} onChangeText={setCode} placeholder="CP-13" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Nombre" value={name} onChangeText={setName} placeholder="Punto de reunión 1" />
            </View>
          </View>
          <Field label="Zona / área" value={zone} onChangeText={setZone} placeholder="Perímetro, andenes, oficinas…" />

          <Text style={[T.tiny, { color: C.muted }]}>MÉTODO DE VERIFICACIÓN</Text>
          <View style={{ flexDirection: 'row', gap: 7 }}>
            {METHODS.map((m) => (
              <Chip
                key={m.key}
                label={m.label}
                tone={method === m.key ? 'primary' : 'neutral'}
                selected={method === m.key}
                onPress={() => setMethod(m.key)}
              />
            ))}
          </View>

          <Text style={[T.tiny, { color: C.muted }]}>RIESGO</Text>
          <View style={{ flexDirection: 'row', gap: 7 }}>
            {RISKS.map((r) => (
              <Chip
                key={r.key}
                label={r.label}
                tone={risk === r.key ? 'primary' : 'neutral'}
                selected={risk === r.key}
                onPress={() => setRisk(r.key)}
              />
            ))}
            <Chip
              label={photo ? 'Foto obligatoria' : 'Foto opcional'}
              tone={photo ? 'primary' : 'neutral'}
              selected={photo}
              onPress={() => setPhoto((v) => !v)}
            />
          </View>

          <Field
            label="Checklist del punto (uno por línea)"
            value={checklist}
            onChangeText={setChecklist}
            placeholder={'Portón cerrado con candado\nSin obstrucciones\nAlumbrado funcionando'}
            multiline
          />

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="Radio GPS (m)" value={radius} onChangeText={setRadius} placeholder="25" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Latitud" value={lat} onChangeText={setLat} placeholder="opcional" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Longitud" value={lng} onChangeText={setLng} placeholder="opcional" />
            </View>
          </View>
          <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
            Sin latitud y longitud la app no puede comprobar que el guardia estuvo en el punto.
          </Text>

          <Text style={[T.tiny, { color: C.muted }]}>UBICACIÓN EN EL PLANO</Text>
          <Card style={{ padding: 8 }}>
            <PlantMap
              checkpoints={[{
                id: 'preview',
                code: code || 'CP',
                name: name || 'Nuevo punto',
                zone,
                method,
                risk,
                requiresPhoto: photo,
                checklist: [],
                x: posX,
                y: posY,
              } as Checkpoint]}
              statusOf={() => 'pending'}
              selected="preview"
              height={168}
              onPick={(x, y) => {
                setPosX(x);
                setPosY(y);
              }}
            />
          </Card>
          <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
            Toca el plano para mover el punto. Queda en x {posX} · y {posY}.
          </Text>

          <Btn
            label={editing ? 'Guardar cambios' : 'Agregar a la ronda'}
            icon="checkmark-circle-outline"
            onPress={save}
            loading={busy}
            disabled={!code.trim() || !name.trim()}
            small
          />
        </Card>
      ) : null}

      <SectionTitle>{`${points.length} puntos en la ruta`}</SectionTitle>

      {loading ? (
        <Card>
          <View style={{ paddingVertical: 18, alignItems: 'center' }}>
            <ActivityIndicator color={C.primary} />
          </View>
        </Card>
      ) : null}

      {!loading && !points.length ? (
        <Card>
          <Empty icon="navigate-outline" text="Todavía no hay puntos en la ronda. Agrega el primero." />
        </Card>
      ) : null}

      <Card style={{ paddingVertical: 2 }}>
        {points.map((point, i) => (
          <View key={point.id}>
            {i > 0 ? <Divider /> : null}
            <View style={{ paddingVertical: 11, paddingHorizontal: 13, opacity: point.active ? 1 : 0.55 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '800', width: 26 }}>{i + 1}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: C.text, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>
                    {point.code} · {point.name}
                  </Text>
                  <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
                    {point.zone || 'General'} · {point.method.toUpperCase()} · riesgo {riskLabel(point.risk).toLowerCase()} ·{' '}
                    {point.checklist.length} {point.checklist.length === 1 ? 'verificación' : 'verificaciones'}
                    {typeof point.lat === 'number' ? ' · con GPS' : ' · sin GPS'}
                  </Text>
                </View>
                {point.active ? (
                  <Chip label={point.method.toUpperCase()} tone="neutral" />
                ) : (
                  <Chip label="inactivo" tone="warn" />
                )}
              </View>

              <View style={{ flexDirection: 'row', gap: 6, marginTop: 9, marginLeft: 36 }}>
                <MiniBtn icon="arrow-up" label="Subir" onPress={() => move(point, -1)} disabled={i === 0} />
                <MiniBtn icon="arrow-down" label="Bajar" onPress={() => move(point, 1)} disabled={i === points.length - 1} />
                <MiniBtn icon="create-outline" label="Editar" onPress={() => startEdit(point)} />
                {point.active ? (
                  <MiniBtn icon="trash-outline" label="Quitar" onPress={() => setConfirmId(point.id)} danger />
                ) : (
                  <MiniBtn icon="refresh-outline" label="Reactivar" onPress={() => restore(point)} />
                )}
              </View>

              {confirmId === point.id ? (
                <View style={{ marginTop: 9, marginLeft: 36, gap: 7 }}>
                  <Text style={{ color: C.warn, fontSize: 10.5, fontWeight: '700' }}>
                    ¿Quitar {point.code} de la ronda? Si ya tiene verificaciones se desactiva, no se borra.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 7 }}>
                    <Btn label="Sí, quitar" variant="danger" onPress={() => remove(point)} small />
                    <Btn label="Cancelar" variant="ghost" onPress={() => setConfirmId(null)} small />
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </Card>

      <Text style={{ color: C.mutedSoft, fontSize: 10, textAlign: 'center', marginTop: S.md, fontWeight: '600' }}>
        El orden de esta lista es el orden en que el guardia recorre la ronda.
      </Text>
    </Screen>
  );
}

function MiniBtn({
  icon, label, onPress, disabled, danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6,
        borderRadius: R.sm, borderWidth: 1, borderColor: C.line, backgroundColor: C.surfaceAlt,
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Ionicons name={icon} size={11} color={danger ? C.danger : C.silver} />
      <Text style={{ color: danger ? C.danger : C.silver, fontSize: 9.5, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}
