import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { C, R, S, T } from '../theme';
import { useApp } from '../lib/store';
import { isBackendConfigured } from '../lib/supabase';
import { APP_VERSION } from '../lib/config';

type NavItem = {
  label: string;
  href: string;
  icon: keyof typeof Ionicons.glyphMap;
  match: string[];
  adminOnly?: boolean;
};

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Operación',
    items: [
      { label: 'Panel de la planta', href: '/panel', icon: 'grid-outline', match: ['/panel'] },
      { label: 'Turno en curso', href: '/(tabs)', icon: 'shield-half-outline', match: ['/', '/index'] },
      { label: 'Ronda y plano', href: '/ronda', icon: 'navigate-outline', match: ['/ronda'] },
      { label: 'Bitácora', href: '/bitacora', icon: 'book-outline', match: ['/bitacora'] },
      { label: 'Caseta y visitas', href: '/caseta', icon: 'people-outline', match: ['/caseta'] },
    ],
  },
  {
    title: 'Control',
    items: [
      { label: 'Incidentes', href: '/incidente/nuevo', icon: 'warning-outline', match: ['/incidente'] },
      { label: 'Reporte de turno', href: '/reporte', icon: 'document-text-outline', match: ['/reporte'] },
      { label: 'Usuarios del sitio', href: '/admin/usuarios', icon: 'people-circle-outline', match: ['/admin/usuarios'], adminOnly: true },
      { label: 'Puntos de la ronda', href: '/admin/puntos', icon: 'navigate-circle-outline', match: ['/admin/puntos'], adminOnly: true },
      { label: 'QRs de los puntos', href: '/admin/qr', icon: 'qr-code-outline', match: ['/admin/qr'], adminOnly: true },
      { label: 'Cuenta y ajustes', href: '/mas', icon: 'settings-outline', match: ['/mas'] },
    ],
  },
];

export function DesktopSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { session, logout, site, state, pending } = useApp();
  const openIncidents = state.incidents.filter((i) => i.status !== 'cerrado').length;

  const isActive = (item: NavItem) =>
    item.match.some((m) => (m === '/' ? pathname === '/' : pathname === m || pathname.startsWith(`${m}/`)));

  const go = (href: string) => router.push(href as never);

  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <View style={styles.mark}>
          <Ionicons name="shield-checkmark" size={19} color={C.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: '800', letterSpacing: -0.3 }}>Rondex</Text>
          <Text style={{ color: C.mutedSoft, fontSize: 9.5, fontWeight: '700', letterSpacing: 1.1 }}>
            CADA RONDA BAJO CONTROL
          </Text>
        </View>
      </View>

      <View style={styles.siteBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Ionicons name="business" size={13} color={C.primary} />
          <Text style={{ color: C.silver, fontSize: 11.5, fontWeight: '700', flex: 1 }} numberOfLines={1}>
            {site.name}
          </Text>
        </View>
        <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '700', marginTop: 3 }}>
          {site.code} · {site.timezone}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: S.lg }}>
        {GROUPS.map((group) => (
          <View key={group.title} style={{ marginTop: S.lg }}>
            <Text style={[T.tiny, { color: C.mutedSoft, paddingHorizontal: 12, marginBottom: 6 }]}>
              {group.title.toUpperCase()}
            </Text>
            {group.items.filter((item) => !item.adminOnly || session?.role === 'admin').map((item) => {
              const active = isActive(item);
              return (
                <Pressable
                  key={item.label}
                  onPress={() => go(item.href)}
                  style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && { opacity: 0.75 }]}
                >
                  {active ? <View style={styles.accent} /> : null}
                  <Ionicons name={item.icon} size={16} color={active ? C.primary : C.muted} />
                  <Text
                    style={{
                      flex: 1, fontSize: 12.5, fontWeight: active ? '800' : '600',
                      color: active ? C.text : C.silver,
                    }}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  {item.label === 'Incidentes' && openIncidents > 0 ? (
                    <View style={styles.pill}>
                      <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '800' }}>{openIncidents}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}

        <View style={styles.statusBox}>
          <StatusLine
            icon={isBackendConfigured ? 'cloud-done-outline' : 'cloud-offline-outline'}
            label={isBackendConfigured ? 'Supabase conectado' : 'Modo local'}
            ok={isBackendConfigured}
          />
          <StatusLine
            icon="cloud-upload-outline"
            label={pending ? `${pending} en cola` : 'Cola vacía'}
            ok={pending === 0}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.avatar}>
          <Text style={{ color: C.primary, fontSize: 12, fontWeight: '800' }}>{session?.initials ?? '—'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.silver, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
            {session?.name ?? 'Sin sesión'}
          </Text>
          <Text style={{ color: C.mutedSoft, fontSize: 10, fontWeight: '700' }} numberOfLines={1}>
            {session?.role === 'admin' ? 'Administrador' : session?.role === 'supervisor' ? 'Supervisor' : 'Guardia'}
          </Text>
        </View>
        <Pressable
          onPress={() => { logout(); router.replace('/login'); }}
          style={({ pressed }) => [styles.logout, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="log-out-outline" size={15} color={C.muted} />
        </Pressable>
      </View>

      <Text style={{ color: C.line, fontSize: 9, fontWeight: '700', textAlign: 'center', paddingBottom: 10 }}>
        Rondex {APP_VERSION} · sitio PC
      </Text>
    </View>
  );
}

function StatusLine({
  icon, label, ok,
}: {
  icon: keyof typeof Ionicons.glyphMap; label: string; ok: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Ionicons name={icon} size={12} color={C.mutedSoft} />
      <Text style={{ color: C.muted, fontSize: 10.5, fontWeight: '600', flex: 1 }} numberOfLines={1}>{label}</Text>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: ok ? C.success : C.warn }} />
    </View>
  );
}

const styles = {
  sidebar: {
    width: 244,
    backgroundColor: '#071022',
    borderRightWidth: 1,
    borderRightColor: C.lineSoft,
    paddingTop: S.lg,
    paddingHorizontal: S.sm,
  } as const,
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingBottom: S.md,
  } as const,
  mark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: C.primaryGlow,
    borderWidth: 1,
    borderColor: C.primaryLine,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  siteBox: {
    backgroundColor: C.surface,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: 9,
    paddingHorizontal: 11,
    marginHorizontal: 4,
  } as const,
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: R.sm,
    marginHorizontal: 4,
    marginBottom: 2,
  } as const,
  navItemActive: {
    backgroundColor: C.primaryGlow,
    borderWidth: 1,
    borderColor: C.primaryLine,
  } as const,
  accent: {
    position: 'absolute',
    left: -1,
    top: 8,
    bottom: 8,
    width: 2,
    borderRadius: 2,
    backgroundColor: C.primary,
  } as const,
  pill: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: C.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  } as const,
  statusBox: {
    marginTop: S.xl,
    marginHorizontal: 8,
    gap: 7,
    paddingTop: S.md,
    borderTopWidth: 1,
    borderTopColor: C.lineSoft,
  } as const,
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: S.md,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: C.lineSoft,
  } as const,
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.primaryGlow,
    borderWidth: 1,
    borderColor: C.primaryLine,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  logout: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  } as const,
};
