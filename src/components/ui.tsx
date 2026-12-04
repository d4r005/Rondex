import React from 'react';
import {
  ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { C, R, S, T } from '../theme';
import { CONTENT_MAX_WIDTH, useBreakpoint } from '../lib/layout';

export const MARK = require('../../assets/splash-icon.png');
export const LOGO = require('../../assets/logo-rondex.png');

/* ---------------------------------- Layout --------------------------------- */

export function Screen({
  children, scroll = true, padded = true, bottomSpace = 28,
}: {
  children: React.ReactNode; scroll?: boolean; padded?: boolean; bottomSpace?: number;
}) {
  const insets = useSafeAreaInsets();
  const { wide } = useBreakpoint();
  const body = (
    <View
      style={{
        paddingHorizontal: padded ? (wide ? 30 : S.lg) : 0,
        paddingBottom: bottomSpace + insets.bottom,
        width: '100%',
        maxWidth: wide ? CONTENT_MAX_WIDTH : undefined,
        alignSelf: 'center',
      }}
    >
      {children}
    </View>
  );
  return (
    <View style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingTop: insets.top + (wide ? 26 : 6) }}
          showsVerticalScrollIndicator={false}
        >
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top + (wide ? 26 : 6) }}>{body}</View>
      )}
    </View>
  );
}

export function Header({
  title, subtitle, back = false, right, kicker,
}: {
  title: string; subtitle?: string; back?: boolean; right?: React.ReactNode; kicker?: string;
}) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {back ? (
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="chevron-back" size={20} color={C.silver} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          {kicker ? <Text style={[T.tiny, { color: C.primary }]}>{kicker.toUpperCase()}</Text> : null}
          <Text style={[T.h1, { marginTop: kicker ? 2 : 0 }]} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={[T.small, { marginTop: 3 }]}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

export function SectionTitle({ children, action }: { children: string; action?: React.ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={[T.tiny, { color: C.muted, letterSpacing: 1.4 }]}>{children.toUpperCase()}</Text>
      {action}
    </View>
  );
}

/* ---------------------------------- Surfaces ------------------------------- */

export function Card({
  children, style, glow = false, onPress, tone,
}: {
  children: React.ReactNode; style?: ViewStyle; glow?: boolean; onPress?: () => void;
  tone?: 'default' | 'danger' | 'success' | 'warn';
}) {
  const toneStyle: ViewStyle =
    tone === 'danger'
      ? { borderColor: 'rgba(240,68,56,0.4)', backgroundColor: '#150B12' }
      : tone === 'success'
        ? { borderColor: 'rgba(45,212,167,0.35)', backgroundColor: '#07161A' }
        : tone === 'warn'
          ? { borderColor: 'rgba(245,165,36,0.35)', backgroundColor: '#141007' }
          : {};
  const content = (
    <View style={[styles.card, glow && styles.cardGlow, toneStyle, style]}>{children}</View>
  );
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
        {content}
      </Pressable>
    );
  }
  return content;
}

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: 1, backgroundColor: C.lineSoft }, style]} />;
}

/* ---------------------------------- Buttons -------------------------------- */

type BtnVariant = 'primary' | 'ghost' | 'danger' | 'subtle';

export function Btn({
  label, onPress, variant = 'primary', icon, full = true, small = false, disabled = false, loading = false,
}: {
  label: string; onPress?: () => void; variant?: BtnVariant; icon?: keyof typeof Ionicons.glyphMap;
  full?: boolean; small?: boolean; disabled?: boolean; loading?: boolean;
}) {
  const bg =
    variant === 'primary' ? C.primary : variant === 'danger' ? C.danger : variant === 'subtle' ? C.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? '#03121F' : variant === 'danger' ? '#fff' : C.silver;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor: variant === 'ghost' ? C.line : bg,
          paddingVertical: small ? 9 : 14,
          paddingHorizontal: small ? 14 : 18,
          width: full ? '100%' : undefined,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
          <Text style={{ color: fg, fontWeight: '800', fontSize: small ? 13 : 15, letterSpacing: -0.2 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconBtn({
  icon, onPress, size = 40, color = C.silver, badge,
}: {
  icon: keyof typeof Ionicons.glyphMap; onPress?: () => void; size?: number; color?: string; badge?: number;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.iconBtn, { width: size, height: size }]} hitSlop={8}>
      <Ionicons name={icon} size={size * 0.48} color={color} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/* ---------------------------------- Bits ----------------------------------- */

export function Chip({
  label, tone = 'neutral', icon, onPress, selected,
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warn' | 'danger' | 'primary';
  icon?: keyof typeof Ionicons.glyphMap;
  /** Si se pasa, el chip es un botón (para elegir entre opciones). */
  onPress?: () => void;
  selected?: boolean;
}) {
  const map = {
    neutral: { bg: C.surfaceAlt, fg: C.muted },
    success: { bg: C.successSoft, fg: C.success },
    warn: { bg: C.warnSoft, fg: C.warn },
    danger: { bg: C.dangerSoft, fg: C.danger },
    primary: { bg: C.primaryGlow, fg: C.primary },
  }[tone];
  const body = (
    <>
      {icon ? <Ionicons name={icon} size={11} color={map.fg} /> : null}
      <Text style={{ color: map.fg, fontSize: 11, fontWeight: '800', letterSpacing: 0.2 }}>{label}</Text>
    </>
  );

  if (!onPress) return <View style={[styles.chip, { backgroundColor: map.bg }]}>{body}</View>;

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: map.bg,
          borderWidth: 1,
          borderColor: selected ? C.primary : 'transparent',
          opacity: selected === false ? 0.7 : 1,
        },
      ]}
    >
      {body}
    </Pressable>
  );
}

export function Ring({
  progress, size = 108, stroke = 9, color = C.primary, track = '#16263F', children,
}: {
  progress: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeDasharray={`${circ}`} strokeDashoffset={circ * (1 - clamped)} strokeLinecap="round"
        />
      </Svg>
      {children}
    </View>
  );
}

export function StatTile({
  value, label, tone = 'neutral', icon,
}: {
  value: string; label: string; tone?: 'neutral' | 'success' | 'warn' | 'danger' | 'primary';
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const fg =
    tone === 'success' ? C.success : tone === 'warn' ? C.warn : tone === 'danger' ? C.danger : tone === 'primary' ? C.primary : C.text;
  return (
    <View style={styles.stat}>
      {icon ? <Ionicons name={icon} size={14} color={fg} style={{ marginBottom: 6 }} /> : null}
      <Text style={{ fontSize: 22, fontWeight: '800', color: fg, letterSpacing: -0.8 }}>{value}</Text>
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: C.mutedSoft, marginTop: 2, letterSpacing: 0.4 }}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

export function Field({
  label, value, onChangeText, placeholder, keyboardType, secure, multiline, icon,
}: {
  label?: string; value: string; onChangeText: (t: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'numeric'; secure?: boolean; multiline?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={{ gap: 7 }}>
      {label ? <Text style={[T.tiny, { color: C.muted }]}>{label.toUpperCase()}</Text> : null}
      <View style={[styles.inputWrap, multiline && { alignItems: 'flex-start', paddingVertical: 12 }]}>
        {icon ? <Ionicons name={icon} size={16} color={C.mutedSoft} style={{ marginTop: multiline ? 2 : 0 }} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.mutedSoft}
          keyboardType={keyboardType ?? 'default'}
          secureTextEntry={secure}
          multiline={multiline}
          style={[styles.input, multiline && { minHeight: 74, textAlignVertical: 'top' }]}
        />
      </View>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Empty({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 34, gap: 10 }}>
      <Ionicons name={icon} size={30} color={C.mutedSoft} />
      <Text style={[T.small, { textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}

export function Logo({ width = 210 }: { width?: number }) {
  return <Image source={LOGO} style={{ width, height: width * 0.667 }} resizeMode="contain" />;
}

/* ---------------------------------- Styles --------------------------------- */

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { marginBottom: S.lg, marginTop: S.sm },
  backBtn: {
    width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.line,
  },
  sectionTitle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: S.xl, marginBottom: S.sm,
  },
  card: {
    backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, padding: S.lg,
  },
  cardGlow: {
    borderColor: C.primaryLine,
    backgroundColor: C.surfaceSoft,
    shadowColor: C.primary,
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
  },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: R.md, borderWidth: 1,
  },
  iconBtn: {
    borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.line,
  },
  badge: {
    position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: C.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: R.pill,
  },
  stat: {
    flex: 1, backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1, borderColor: C.line,
    paddingVertical: 12, paddingHorizontal: 12,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: R.md,
    paddingHorizontal: 13, paddingVertical: 12,
  },
  input: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600', outlineStyle: 'none' as never },
});
