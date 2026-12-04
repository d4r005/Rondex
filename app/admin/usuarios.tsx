import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Empty, Field, Header, Screen, SectionTitle } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import {
  createStaff, deleteStaff, listStaff, resetStaffPin, setStaffActive,
} from '../../src/lib/admin';
import { Role, Staff } from '../../src/lib/types';
import { C, R, S, T } from '../../src/theme';

const ROLES: { key: Role; label: string }[] = [
  { key: 'guardia', label: 'Guardia' },
  { key: 'supervisor', label: 'Supervisor' },
  { key: 'admin', label: 'Administrador' },
];

const roleLabel = (role: Role) => ROLES.find((r) => r.key === role)?.label ?? 'Guardia';

/**
 * Alta y baja de usuarios del sitio.
 *
 * La lista sale de `profiles` (vía la función admin-usuarios), no de una lista
 * fija en el código: si un usuario no existe en Supabase, no aparece aquí.
 */
export default function Usuarios() {
  const { session, refresh } = useApp();
  const isAdmin = session?.role === 'admin';

  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [fullName, setFullName] = useState('');
  const [employeeNo, setEmployeeNo] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<Role>('guardia');

  const [openId, setOpenId] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await listStaff();
    setLoading(false);
    if (res.ok) {
      setStaff(res.data);
      setError('');
    } else {
      setError(res.error);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, okMessage: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'No se pudo completar la acción');
      return false;
    }
    setNotice(okMessage);
    await load();
    refresh().catch(() => undefined);
    return true;
  };

  const add = async () => {
    const done = await run(
      () => createStaff({ fullName: fullName.trim(), employeeNo: employeeNo.trim(), pin: pin.trim(), role }),
      'Usuario dado de alta. Ya puede entrar con su número de empleado y PIN.',
    );
    if (done) {
      setFullName('');
      setEmployeeNo('');
      setPin('');
      setRole('guardia');
    }
  };

  const remove = async (person: Staff) => {
    setConfirmId(null);
    const res = await deleteStaff(person.id);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice(
      res.data.mode === 'deleted'
        ? `${person.fullName} se eliminó del sitio.`
        : `${person.fullName} tiene historial de rondas: se desactivó en vez de borrarse.`,
    );
    await load();
    refresh().catch(() => undefined);
  };

  if (!isAdmin) {
    return (
      <Screen>
        <Header back kicker="Administración" title="Usuarios del sitio" subtitle="Solo el administrador" />
        <Card>
          <Empty icon="lock-closed-outline" text="Esta pantalla es solo para el administrador del sitio." />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        back
        kicker="Administración"
        title="Usuarios del sitio"
        subtitle="Altas, bajas y PIN del personal"
        right={<Chip label={`${staff.length} usuarios`} tone="primary" />}
      />

      {error ? (
        <Card tone="danger" style={{ marginBottom: S.md, paddingVertical: 11 }}>
          <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
            <Ionicons name="alert-circle" size={15} color={C.danger} />
            <Text style={{ color: C.danger, fontSize: 11.5, fontWeight: '700', flex: 1 }}>{error}</Text>
          </View>
        </Card>
      ) : null}

      {notice ? (
        <Card tone="success" style={{ marginBottom: S.md, paddingVertical: 11 }}>
          <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
            <Ionicons name="checkmark-circle" size={15} color={C.success} />
            <Text style={{ color: C.success, fontSize: 11.5, fontWeight: '700', flex: 1 }}>{notice}</Text>
          </View>
        </Card>
      ) : null}

      <SectionTitle>Dar de alta</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Field label="Nombre completo" value={fullName} onChangeText={setFullName} placeholder="Nombre y apellidos" icon="person-outline" />
        <Field
          label="Número de empleado"
          value={employeeNo}
          onChangeText={setEmployeeNo}
          placeholder="1187"
          keyboardType="number-pad"
          icon="id-card-outline"
        />
        <Field
          label="PIN inicial"
          value={pin}
          onChangeText={setPin}
          placeholder="mínimo 6 caracteres"
          secure
          icon="key-outline"
        />

        <View style={{ gap: 7 }}>
          <Text style={[T.tiny, { color: C.muted }]}>ROL</Text>
          <View style={{ flexDirection: 'row', gap: 7 }}>
            {ROLES.map((r) => {
              const active = role === r.key;
              return (
                <Pressable
                  key={r.key}
                  onPress={() => setRole(r.key)}
                  style={{
                    flex: 1, paddingVertical: 9, borderRadius: R.sm, alignItems: 'center',
                    backgroundColor: active ? C.primaryGlow : C.surfaceAlt,
                    borderWidth: 1, borderColor: active ? C.primaryLine : C.lineSoft,
                  }}
                >
                  <Text style={{ color: active ? C.primary : C.muted, fontSize: 11, fontWeight: '800' }}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Btn
          label="Dar de alta"
          icon="person-add-outline"
          onPress={add}
          loading={busy}
          disabled={!fullName.trim() || !employeeNo.trim() || pin.trim().length < 6}
        />
        <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
          El correo interno se arma solo: empleado.&lt;número&gt;@naf.mx. El guardia entra con su número y ese PIN
          (6 caracteres como mínimo, que es lo que pide Supabase Auth).
        </Text>
      </Card>

      <SectionTitle>Personal del sitio</SectionTitle>
      {loading ? (
        <Card>
          <View style={{ paddingVertical: 26, alignItems: 'center' }}>
            <ActivityIndicator color={C.primary} />
          </View>
        </Card>
      ) : staff.length ? (
        <Card style={{ paddingVertical: 2 }}>
          {staff.map((person, i) => {
            const open = openId === person.id;
            const confirming = confirmId === person.id;
            return (
              <View key={person.id}>
                {i > 0 ? <Divider /> : null}
                <Pressable
                  onPress={() => {
                    setOpenId(open ? null : person.id);
                    setNewPin('');
                    setConfirmId(null);
                  }}
                  style={{ paddingVertical: 12, paddingHorizontal: 14, gap: 6 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                    <View
                      style={{
                        width: 30, height: 30, borderRadius: 10, backgroundColor: C.surfaceAlt,
                        alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      <Text style={{ color: C.primary, fontSize: 10, fontWeight: '800' }}>
                        {person.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                      </Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ color: C.silver, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>
                        {person.fullName}
                      </Text>
                      <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '600' }}>
                        empleado {person.employeeNo} · {roleLabel(person.role)}
                        {person.email ? ` · ${person.email}` : ''}
                      </Text>
                    </View>
                    <Chip label={person.active ? 'activo' : 'inactivo'} tone={person.active ? 'success' : 'danger'} />
                  </View>

                  {open ? (
                    <View style={{ gap: 9, marginTop: 6 }}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Btn
                          label={person.active ? 'Desactivar' : 'Reactivar'}
                          icon={person.active ? 'pause-circle-outline' : 'play-circle-outline'}
                          variant="subtle"
                          small
                          full={false}
                          onPress={() =>
                            run(
                              () => setStaffActive(person.id, !person.active),
                              person.active
                                ? `${person.fullName} ya no puede iniciar sesión.`
                                : `${person.fullName} puede volver a iniciar sesión.`,
                            )
                          }
                        />
                        <Btn
                          label="Eliminar"
                          icon="trash-outline"
                          variant="danger"
                          small
                          full={false}
                          onPress={() => setConfirmId(person.id)}
                        />
                      </View>

                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                        <View style={{ flex: 1 }}>
                          <Field label="Nuevo PIN" value={newPin} onChangeText={setNewPin} secure placeholder="mínimo 6 caracteres" />
                        </View>
                        <Btn
                          label="Guardar"
                          icon="key-outline"
                          variant="subtle"
                          small
                          full={false}
                          disabled={newPin.trim().length < 6}
                          onPress={async () => {
                            const done = await run(
                              () => resetStaffPin(person.id, newPin.trim()),
                              `PIN actualizado para ${person.fullName}.`,
                            );
                            if (done) setNewPin('');
                          }}
                        />
                      </View>

                      {confirming ? (
                        <Card tone="danger" style={{ paddingVertical: 11 }}>
                          <Text style={{ color: C.danger, fontSize: 11.5, fontWeight: '700', marginBottom: 8 }}>
                            ¿Eliminar a {person.fullName}? Si tiene historial de rondas se desactiva en lugar de borrarse.
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <Btn label="Sí, eliminar" variant="danger" small full={false} onPress={() => remove(person)} />
                            <Btn label="Cancelar" variant="ghost" small full={false} onPress={() => setConfirmId(null)} />
                          </View>
                        </Card>
                      ) : null}
                    </View>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </Card>
      ) : (
        <Card>
          <Empty icon="people-outline" text="Todavía no hay usuarios en el sitio. Da de alta al primero arriba." />
        </Card>
      )}

      <Text style={{ color: C.mutedSoft, fontSize: 10, textAlign: 'center', marginTop: S.lg, fontWeight: '600' }}>
        Los usuarios viven en Supabase Auth y su rol en profiles. Nada de esto está escrito en la app.
      </Text>
    </Screen>
  );
}
