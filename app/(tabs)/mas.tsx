import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Chip, Divider, Header, Screen, SectionTitle } from '../../src/components/ui';
import { useApp } from '../../src/lib/store';
import { isBackendConfigured } from '../../src/lib/supabase';
import { APP_VERSION, BUILD } from '../../src/lib/config';
import { C, R, S, T } from '../../src/theme';

export default function Mas() {
  const router = useRouter();
  const { session, logout, state, pending, sync, site, checkpoints, source, refreshing, refresh, staff } = useApp();
  const openIncidents = state.incidents.filter((i) => i.status !== 'cerrado').length;

  const items: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; href: string }[] = [
    ...(session?.role === 'admin'
      ? [
        { icon: 'people-circle-outline' as const, label: 'Usuarios del sitio', value: `${staff.length} en total`, href: '/admin/usuarios' },
        { icon: 'navigate-circle-outline' as const, label: 'Puntos de la ronda', value: `${checkpoints.length} puntos`, href: '/admin/puntos' },
        { icon: 'qr-code-outline' as const, label: 'QRs de los puntos', value: 'Imprimir', href: '/admin/qr' },
      ]
      : []),
    { icon: 'warning-outline', label: 'Incidentes', value: `${openIncidents} abiertos`, href: '/incidente/nuevo' },
    { icon: 'construct-outline', label: 'Hallazgos de área', value: `${state.findings.filter((f) => f.status === 'abierto').length} abiertos`, href: '/reporte' },
    { icon: 'document-text-outline', label: 'Reporte de turno', value: 'PDF', href: '/reporte' },
    { icon: 'speedometer-outline', label: 'Panel del supervisor', value: 'Web', href: '/panel' },
  ];

  return (
    <Screen>
      <Header title="Más" subtitle="Cuenta, reportes y estado de la app" kicker="Rondex" />

      <Card glow>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <View
            style={{
              width: 52, height: 52, borderRadius: 16, backgroundColor: C.primaryGlow,
              borderWidth: 1, borderColor: C.primaryLine, alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Text style={{ color: C.primary, fontSize: 17, fontWeight: '800' }}>{session?.initials ?? 'MR'}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[T.h3, { fontSize: 15 }]}>{session?.name ?? 'Sin sesión'}</Text>
            <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600' }}>
              {session
                ? `${session.email ?? `Empleado ${session.employeeNo}`} · ${session.role === 'admin' ? 'Administración' : session.shift}`
                : 'Sin sesión'}
            </Text>
          </View>
          <Chip label={session?.role ?? 'guardia'} tone="primary" />
        </View>
        <Divider style={{ marginVertical: 13 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="business-outline" size={14} color={C.mutedSoft} />
          <Text style={{ color: C.muted, fontSize: 11.5, fontWeight: '600', flex: 1 }}>
            {site.name} · {site.code}
          </Text>
          <Text style={{ color: C.mutedSoft, fontSize: 11, fontWeight: '600' }}>1 sitio</Text>
        </View>
      </Card>

      <SectionTitle>Operación</SectionTitle>
      <Card style={{ paddingVertical: 2 }}>
        {items.map((it, i) => (
          <View key={it.label}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              onPress={() => router.push(it.href as never)}
              style={({ pressed }) => [{
                flexDirection: 'row', alignItems: 'center', gap: 11,
                paddingVertical: 13, paddingHorizontal: 14, opacity: pressed ? 0.7 : 1,
              }]}
            >
              <Ionicons name={it.icon as never} size={17} color={C.primary} />
              <Text style={{ color: C.silver, fontSize: 13, fontWeight: '700', flex: 1 }}>{it.label}</Text>
              <Text style={{ color: C.mutedSoft, fontSize: 11, fontWeight: '700' }}>{it.value}</Text>
              <Ionicons name="chevron-forward" size={15} color={C.line} />
            </Pressable>
          </View>
        ))}
      </Card>

      <SectionTitle>Estado del dispositivo</SectionTitle>
      <Card style={{ gap: 11 }}>
        <StatusRow icon="navigate-circle-outline" label="GPS" value="Activo" ok />
        <StatusRow icon="camera-outline" label="Cámara" value="Lista" ok />
        <StatusRow
          icon="cloud-outline"
          label="Servidor"
          value={isBackendConfigured ? 'Conectado' : 'Modo local'}
          ok={isBackendConfigured}
        />
        <StatusRow
          icon="cloud-upload-outline"
          label="Cola de envío"
          value={pending ? `${pending} pendientes` : 'Vacía'}
          ok={pending === 0}
        />
        <StatusRow
          icon="albums-outline"
          label="Catálogo"
          value={source === 'supabase' ? `${checkpoints.length} puntos · Supabase` : `${checkpoints.length} puntos · local`}
          ok={source === 'supabase'}
        />
      </Card>

      <View style={{ marginTop: S.md, gap: 9 }}>
        <Btn label="Sincronizar ahora" icon="sync-outline" variant="subtle" onPress={() => sync()} />
        <Btn
          label={refreshing ? 'Trayendo catálogo…' : 'Traer catálogo del servidor'}
          icon="refresh-outline"
          variant="ghost"
          onPress={() => { refresh(); }}
        />
      </View>

      <View style={{ marginTop: S.lg }}>
        <Btn label="Cerrar sesión" icon="log-out-outline" variant="ghost" onPress={() => { logout(); router.replace('/login'); }} />
      </View>

      <View style={{ alignItems: 'center', marginTop: S.xl, gap: 3 }}>
        <Text style={[T.tiny, { color: C.mutedSoft }]}>RONdex · {APP_VERSION}</Text>
        <Text style={{ color: C.line, fontSize: 10, fontWeight: '600' }}>{BUILD}</Text>
      </View>
    </Screen>
  );
}

function StatusRow({
  icon, label, value, ok,
}: {
  icon: keyof typeof Ionicons.glyphMap; label: string; value: string; ok: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Ionicons name={icon} size={15} color={C.mutedSoft} />
      <Text style={{ color: C.muted, fontSize: 12, fontWeight: '600', flex: 1 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ok ? C.success : C.warn }} />
        <Text style={{ color: ok ? C.success : C.warn, fontSize: 11, fontWeight: '800' }}>{value}</Text>
      </View>
    </View>
  );
}
