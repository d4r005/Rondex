import React, { useState } from 'react';
import { GestureResponderEvent, Pressable, View } from 'react-native';
import Svg, {
  Circle, ClipPath, Defs, G, Image as SvgImage, Rect, Text as SvgText,
} from 'react-native-svg';
import { Checkpoint } from '../lib/types';
import { PLANO_ASPECT, PLANO_URL } from '../lib/plano';
import { C } from '../theme';

type Status = 'ok' | 'pending' | 'late' | 'issue';

const STATUS_COLOR: Record<Status, string> = {
  ok: C.success,
  pending: '#4A5E7E',
  late: C.danger,
  issue: C.warn,
};

const VBW = 100;
const VBH = 100 / PLANO_ASPECT;

/**
 * Plano real de la planta con los puntos de la ronda encima.
 *
 * Cada punto se dibuja en `checkpoints.map_x/map_y` (0-100 sobre la imagen), así
 * que mover el punto en el administrador lo mueve aquí. Si se pasa `onPick`, el
 * plano se puede tocar y devuelve la coordenada tocada: es lo que usa el editor
 * para ubicar un punto.
 */
export function PlantMap({
  checkpoints, statusOf, height = 210, selected, onPick,
}: {
  checkpoints: Checkpoint[];
  statusOf: (id: string) => Status;
  height?: number;
  selected?: string;
  onPick?: (x: number, y: number) => void;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });

  const handlePick = (e: GestureResponderEvent) => {
    if (!onPick || !box.w || !box.h) return;
    const { locationX, locationY } = e.nativeEvent;
    if (typeof locationX !== 'number' || typeof locationY !== 'number') return;

    // El SVG se centra en la tarjeta (preserveAspectRatio "meet"): hay que
    // descontar el margen antes de convertir a coordenadas del plano.
    const scale = Math.min(box.w / VBW, box.h / VBH);
    const offX = (box.w - VBW * scale) / 2;
    const offY = (box.h - VBH * scale) / 2;
    const x = (locationX - offX) / scale;
    const y = (locationY - offY) / scale;
    if (x < 0 || y < 0 || x > VBW || y > VBH) return;

    onPick(Math.round((x / VBW) * 1000) / 10, Math.round((y / VBH) * 1000) / 10);
  };

  return (
    <View
      style={{ height, width: '100%' }}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <Pressable onPress={handlePick} disabled={!onPick} style={{ flex: 1 }}>
        <Svg viewBox={`0 0 ${VBW} ${VBH}`} width="100%" height="100%">
          <Defs>
            <ClipPath id="plano">
              <Rect x={0} y={0} width={VBW} height={VBH} rx={2} />
            </ClipPath>
          </Defs>

          <G clipPath="url(#plano)">
            <SvgImage
              href={{ uri: PLANO_URL }}
              x={0}
              y={0}
              width={VBW}
              height={VBH}
              preserveAspectRatio="xMidYMid meet"
            />
          </G>

          {checkpoints.map((cp, i) => {
            const st = statusOf(cp.id);
            const color = STATUS_COLOR[st];
            const isSel = selected === cp.id;
            const cx = cp.x;
            const cy = (cp.y / 100) * VBH;
            const labelRight = cx <= 88;
            const num = String(i + 1).padStart(2, '0');

            return (
              <G key={cp.id}>
                {isSel ? (
                  <Circle cx={cx} cy={cy} r={6.2} fill="none" stroke={color} strokeWidth={0.6} strokeDasharray="1.4 1.2" />
                ) : null}
                {/* disco blanco: el plano es claro y las líneas se comen el punto */}
                <Circle cx={cx} cy={cy} r={3.2} fill="#FFFFFF" opacity={0.92} />
                <Circle cx={cx} cy={cy} r={2.6} fill={`${color}44`} stroke={color} strokeWidth={0.6} />
                <Circle cx={cx} cy={cy} r={1.1} fill={color} />

                {/* número con halo blanco para que se lea sobre el plano */}
                <SvgText
                  x={labelRight ? cx + 3.6 : cx - 3.6}
                  y={cy + 1}
                  fill="#FFFFFF"
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                  fontSize={2.8}
                  fontWeight="700"
                  textAnchor={labelRight ? 'start' : 'end'}
                >
                  {num}
                </SvgText>
                <SvgText
                  x={labelRight ? cx + 3.6 : cx - 3.6}
                  y={cy + 1}
                  fill="#101828"
                  fontSize={2.8}
                  fontWeight="700"
                  textAnchor={labelRight ? 'start' : 'end'}
                >
                  {num}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </Pressable>
    </View>
  );
}
