import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Empty, Field, Header, Screen, SectionTitle, StatTile } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { time } from '../../src/lib/format';
import { C, R, S, T } from '../../src/theme';

export default function Caseta() {
  const { state, addVisit, checkoutVisit, toggleKey } = useApp();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [plate, setPlate] = useState('');
  const [host, setHost] = useState('');
  const [purpose, setPurpose] = useState('');

  const inside = state.visits.filter((v) => !v.outAt);
  const today = state.visits.filter((v) => v.outAt);

  const save = () => {
    if (!name.trim()) return;
    addVisit({
      name: name.trim(),
      company: company.trim() || 'Sin empresa',
      plate: plate.trim() || undefined,
      host: host.trim() || 'Recepción',
      purpose: purpose.trim() || 'Visita general',
    });
    setName(''); setCompany(''); setPlate(''); setHost(''); setPurpose('');
    setOpen(false);
  };

  return (
    <Screen>
      <Header title="Caseta" subtitle="Visitantes, proveedores y llaves" kicker="Acceso principal" />

      <View style={{ flexDirection: 'row', gap: 9 }}>
        <StatTile value={String(inside.length)} label="Dentro" tone="primary" icon="people" />
        <StatTile value={String(today.length)} label="Salidas" tone="success" icon="exit-outline" />
        <StatTile value={String(state.keys.filter((k) => !k.inAt).length)} label="Llaves fuera" tone="warn" icon="key" />
      </View>

      <View style={{ marginTop: S.lg }}>
        <Btn
          label={open ? 'Cerrar formulario' : 'Registrar entrada'}
          icon={open ? 'close' : 'add'}
          variant={open ? 'ghost' : 'primary'}
          onPress={() => setOpen((v) => !v)}
        />
      </View>

      {open ? (
        <Card style={{ marginTop: S.md, gap: 11 }}>
          <Field label="Nombre" value={name} onChangeText={setName} placeholder="Nombre completo" icon="person-outline" />
          <Field label="Empresa" value={company} onChangeText={setCompany} placeholder="Proveedor o empresa" icon="business-outline" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="Placas" value={plate} onChangeText={setPlate} placeholder="NL-0000-A" icon="car-outline" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Anfitrión" value={host} onChangeText={setHost} placeholder="Área" icon="person-add-outline" />
            </View>
          </View>
          <Field label="Motivo" value={purpose} onChangeText={setPurpose} placeholder="Entrega, servicio, auditoría…" />
          <Btn label="Dar acceso y generar gafete" icon="checkmark-circle-outline" onPress={save} small />
        </Card>
      ) : null}

      <SectionTitle>Dentro de la planta</SectionTitle>
      <View style={{ gap: 10 }}>
        {!inside.length ? (
          <Card>
            <Empty icon="people-outline" text="No hay visitantes dentro de la planta." />
          </Card>
        ) : null}
        {inside.map((v) => (
          <Card key={v.id} style={{ padding: 13 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <View
                style={{
                  width: 36, height: 36, borderRadius: 12, backgroundColor: C.primaryGlow,
                  alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.primaryLine,
                }}
              >
                <Text style={{ color: C.primary, fontSize: 11, fontWeight: '800' }}>{v.badge}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: C.text, fontSize: 13.5, fontWeight: '700' }}>{v.name}</Text>
                <Text style={{ color: C.muted, fontSize: 10.5, fontWeight: '600' }}>
                  {v.company} · {v.purpose}
                </Text>
                <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
                  Entró {time(v.inAt)} · anfitrión {v.host}{v.plate ? ` · ${v.plate}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => checkoutVisit(v.id)}
                style={{
                  paddingHorizontal: 10, paddingVertical: 7, borderRadius: R.sm,
                  backgroundColor: C.surfaceAlt, borderWidth: 1, borderColor: C.line,
                }}
              >
                <Text style={{ color: C.silver, fontSize: 10.5, fontWeight: '800' }}>Salida</Text>
              </Pressable>
            </View>
          </Card>
        ))}
      </View>

      <SectionTitle>Control de llaves</SectionTitle>
      <Card style={{ paddingVertical: 2 }}>
        {!state.keys.length ? <Empty icon="key-outline" text="Sin llaves registradas todavía." /> : null}
        {state.keys.map((k, i) => (
          <View key={k.id}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              onPress={() => toggleKey(k.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 12, paddingHorizontal: 14 }}
            >
              <Ionicons name={k.inAt ? 'lock-closed' : 'lock-open'} size={16} color={k.inAt ? C.success : C.warn} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: C.silver, fontSize: 12.5, fontWeight: '700' }}>{k.keyName}</Text>
                <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600' }}>
                  {k.inAt ? `Devuelta ${time(k.inAt)}` : `${k.holder} · desde ${time(k.outAt)}`}
                </Text>
              </View>
              <Chip label={k.inAt ? 'en caseta' : 'prestada'} tone={k.inAt ? 'success' : 'warn'} />
            </Pressable>
          </View>
        ))}
      </Card>

      <SectionTitle>Salidas de hoy</SectionTitle>
      <View style={{ gap: 8 }}>
        {!today.length ? (
          <Text style={{ color: C.mutedSoft, fontSize: 11, fontWeight: '600' }}>Sin salidas registradas hoy.</Text>
        ) : null}
        {today.map((v) => (
          <View
            key={v.id}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 10, paddingHorizontal: 13,
              backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1, borderColor: C.lineSoft,
            }}
          >
            <Ionicons name="checkmark-circle-outline" size={14} color={C.success} />
            <Text style={{ color: C.silver, fontSize: 12, fontWeight: '700', flex: 1 }}>{v.name}</Text>
            <Text style={{ color: C.mutedSoft, fontSize: 10.5, fontWeight: '600' }}>
              {time(v.inAt)} – {v.outAt ? time(v.outAt) : '—'}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}
