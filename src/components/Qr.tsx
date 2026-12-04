import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';

/**
 * QR de cada punto de control.
 *
 * El contenido lleva el prefijo RONDEXX: para que un QR cualquiera que solo
 * diga "CP-01" no sirva como evidencia. El escáner acepta con o sin prefijo.
 */
export const QR_PREFIX = 'RONDEXX:';

export const qrValue = (code: string) => `${QR_PREFIX}${code.trim().toUpperCase()}`;

/** Quita el prefijo si viene; deja el código limpio. */
export const qrCode = (raw: string) => raw.trim().replace(new RegExp(`^${QR_PREFIX}`, 'i'), '').trim().toUpperCase();

export function Qr({ value, size = 120, color = '#101828' }: { value: string; size?: number; color?: string }) {
  const { count, isDark } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const total = qr.getModuleCount();
    const dark = (row: number, col: number) => qr.isDark(row, col);
    return { count: total, isDark: dark };
  }, [value]);

  const cell = size / count;
  const modules: React.ReactNode[] = [];
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!isDark(row, col)) continue;
      modules.push(
        <Rect key={`${row}-${col}`} x={col * cell} y={row * cell} width={cell} height={cell} fill={color} />,
      );
    }
  }

  return (
    <View style={{ backgroundColor: '#FFFFFF', padding: 4, borderRadius: 6 }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect width={size} height={size} fill="#FFFFFF" />
        {modules}
      </Svg>
    </View>
  );
}

/** SVG en texto, para la hoja que se imprime. */
export function qrSvgTag(value: string, cellSize = 4, margin = 2): string {
  const qr = qrcode(0, 'M');
  qr.addData(value);
  qr.make();
  return qr.createSvgTag({ cellSize, margin });
}
