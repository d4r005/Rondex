import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Empty, Field, Header, Screen, SectionTitle } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { ago, time } from '../../src/lib/format';
import { LogKind } from '../../src/lib/types';
import { C, R, S, T } from '../../src/theme';

const FILTERS: { key: 'todos' | LogKind; label: string }[] = [
  { key: 'todos', label: 'Todo' },
  { key: 'novedad', label: 'Novedades' },
  { key: 'consigna', label: 'Consignas' },
  { key: 'entrega', label: 'Entregas' },
];

const KIND_META: Record<LogKind, { label: string; color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  novedad: { label: 'Novedad', color: C.warn, icon: 'alert-circle' },
  consigna: { label: 'Consigna', color: C.primary, icon: 'clipboard' },
  entrega: { label: 'Entrega de turno', color: C.success, icon: 'swap-horizontal' },
};

export default function Bitacora() {
  const { state, addLog } = useApp();
  const [filter, setFilter] = useState<'todos' | LogKind>('todos');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<LogKind>('novedad');

  const entries = state.log.filter((l) => filter === 'todos' || l.kind === filter);

  const save = () => {
    if (!text.trim()) return;
    addLog(kind, text.trim());
    setText('');
  };

  return (
    <Screen>
      <Header title="Bitácora" subtitle="Libro de novedades y entrega de turno" kicker="Planta NAF" />

      <Card glow>
        <View style={{ flexDirection: 'row', gap: 7, marginBottom: 12 }}>
          {(Object.keys(KIND_META) as LogKind[]).map((k) => {
            const active = kind === k;
            return (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={{
                  flex: 1, paddingVertical: 8, borderRadius: R.sm, alignItems: 'center',
                  backgroundColor: active ? `${KIND_META[k].color}22` : C.surfaceAlt,
                  borderWidth: 1, borderColor: active ? `${KIND_META[k].color}66` : C.lineSoft,
                }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? KIND_META[k].color : C.muted }}>
                  {KIND_META[k].label.split(' ')[0]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Field
          value={text}
          onChangeText={setText}
          placeholder="Escribe la novedad, consigna o entrega de turno…"
          multiline
        />
        <View style={{ marginTop: 11 }}>
          <Btn label="Registrar en bitácora" icon="add-circle-outline" onPress={save} disabled={!text.trim()} small />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 7, marginTop: S.lg }}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={{
                paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill,
                backgroundColor: active ? C.primaryGlow : C.surface,
                borderWidth: 1, borderColor: active ? C.primaryLine : C.line,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: active ? C.primary : C.muted }}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>{`${entries.length} registros`}</SectionTitle>

      <View style={{ gap: 10 }}>
        {!entries.length ? (
          <Card>
            <Empty icon="book-outline" text="Sin registros en la bitácora todavía." />
          </Card>
        ) : null}
        {entries.map((e) => {
          const meta = KIND_META[e.kind];
          return (
            <Card key={e.id} style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <View
                  style={{
                    width: 24, height: 24, borderRadius: 8, backgroundColor: `${meta.color}1E`,
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Ionicons name={meta.icon} size={12} color={meta.color} />
                </View>
                <Text style={{ color: meta.color, fontSize: 10, fontWeight: '800', letterSpacing: 0.5, flex: 1 }}>
                  {meta.label.toUpperCase()} · {e.shift.toUpperCase()}
                </Text>
                <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '700' }}>{time(e.createdAt)}</Text>
              </View>
              <Text style={{ color: C.silver, fontSize: 13, lineHeight: 20, fontWeight: '500' }}>{e.text}</Text>
              <Divider style={{ marginVertical: 10 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="person-circle-outline" size={13} color={C.mutedSoft} />
                <Text style={{ color: C.muted, fontSize: 10.5, fontWeight: '600', flex: 1 }}>
                  {e.author} · {ago(e.createdAt)}
                </Text>
                <Ionicons
                  name={e.synced ? 'cloud-done-outline' : 'cloud-upload-outline'}
                  size={13}
                  color={e.synced ? C.success : C.warn}
                />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
