import React, { useState } from 'react';
import { GestureResponderEvent, Pressable, View } from 'react-native';
import Svg, {
  Circle, ClipPath, Defs, G, Image as SvgImage, Rect, Text as SvgText,
} from 'react-native-svg';
import { Checkpoint } from '../lib/types';
import { DETALLE_POS, PLANO_DETALLE, PLANO_GENERAL, Plano } from '../lib/plano';
import { C } from '../theme';
import { Chip } from './ui';

type Status = 'ok' | 'pending' | 'late' | 'issue';

const STATUS_COLOR: Record<Status, string> = {
  ok: C.success,
  pending: '#4A5E7E',
  late: C.danger,
  issue: C.warn,
};

/** Qué dibujo se está viendo: la planta completa o el acercamiento. */
export type Vista = 'general' | 'detalle';

const VBW = 100;

/**
 * Plano real de la planta con los puntos de la ronda encima.
 *
 * Cada punto se dibuja en `checkpoints.x/y` (0-100 sobre la imagen), así que
 * mover el punto en el administrador lo mueve aquí. Si se pasa `onPick`, el
 * plano se puede tocar y devuelve la coordenada tocada: es lo que usa el editor
 * para ubicar un punto.
 *
 * Con `vista="detalle"` se dibuja el acercamiento de oficinas, laboratorio y
 * comedor y solo se ven los puntos de esas áreas, en la posición que tienen en
 * ese dibujo (`DETALLE_POS`). Ahí no se puede tocar para ubicar: el
 * acercamiento es de consulta.
 */
export function PlantMap({
  checkpoints, statusOf, height = 210, selected, onPick, vista = 'general',
}: {
  checkpoints: Checkpoint[];
  statusOf: (id: string) => Status;
  height?: number;
  selected?: string;
  onPick?: (x: number, y: number) => void;
  vista?: Vista;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });

  const plano: Plano = vista === 'detalle' ? PLANO_DETALLE : PLANO_GENERAL;
  const vbw = VBW;
  const vbh = VBW / plano.aspect;

  /** El número es el orden del punto en la ruta, no el de la lista filtrada. */
  const ruta = new Map(checkpoints.map((cp, i) => [cp.id, i + 1]));

  const puntos = checkpoints
    .map((cp) => {
      const pos = vista === 'detalle' ? DETALLE_POS[cp.code] : { x: cp.x, y: cp.y };
      return pos ? { cp, pos } : null;
    })
    .filter((p): p is { cp: Checkpoint; pos: { x: number; y: number } } => p !== null);

  const pick = vista === 'detalle' ? undefined : onPick;

  const handlePick = (e: GestureResponderEvent) => {
    if (!pick || !box.w || !box.h) return;
    const { locationX, locationY } = e.nativeEvent;
    if (typeof locationX !== 'number' || typeof locationY !== 'number') return;

    // El SVG se centra en la tarjeta (preserveAspectRatio "meet"): hay que
    // descontar el margen antes de convertir a coordenadas del plano.
    const scale = Math.min(box.w / vbw, box.h / vbh);
    const offX = (box.w - vbw * scale) / 2;
    const offY = (box.h - vbh * scale) / 2;
    const x = (locationX - offX) / scale;
    const y = (locationY - offY) / scale;
    if (x < 0 || y < 0 || x > vbw || y > vbh) return;

    pick(Math.round((x / vbw) * 1000) / 10, Math.round((y / vbh) * 1000) / 10);
  };

  const clip = vista === 'detalle' ? 'plano-detalle' : 'plano-general';

  return (
    <View
      style={{ height, width: '100%' }}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <Pressable onPress={handlePick} disabled={!pick} style={{ flex: 1 }}>
        <Svg viewBox={`0 0 ${vbw} ${vbh}`} width="100%" height="100%">
          <Defs>
            <ClipPath id={clip}>
              <Rect x={0} y={0} width={vbw} height={vbh} rx={2} />
            </ClipPath>
          </Defs>

          <G clipPath={`url(#${clip})`}>
            <Rect x={0} y={0} width={vbw} height={vbh} fill="#050B18" />
            <SvgImage
              href={plano.src}
              x={0}
              y={0}
              width={vbw}
              height={vbh}
              preserveAspectRatio="xMidYMid meet"
            />
          </G>

          {puntos.map(({ cp, pos }) => {
            const st = statusOf(cp.id);
            const color = STATUS_COLOR[st];
            const isSel = selected === cp.id;
            const cx = pos.x;
            const cy = (pos.y / 100) * vbh;
            const labelRight = cx <= 88;
            const num = String(ruta.get(cp.id) ?? 0).padStart(2, '0');

            return (
              <G key={cp.id}>
                {isSel ? (
                  <Circle cx={cx} cy={cy} r={6.2} fill="none" stroke={color} strokeWidth={0.6} strokeDasharray="1.4 1.2" />
                ) : null}
                {/* disco oscuro: el plano es de fondo negro y las líneas se comen el punto */}
                <Circle cx={cx} cy={cy} r={3.2} fill="#050B18" opacity={0.9} />
                <Circle cx={cx} cy={cy} r={2.6} fill={`${color}55`} stroke={color} strokeWidth={0.6} />
                <Circle cx={cx} cy={cy} r={1.1} fill={color} />

                {/* número con halo para que se lea sobre el plano */}
                <SvgText
                  x={labelRight ? cx + 3.6 : cx - 3.6}
                  y={cy + 1}
                  fill="#050B18"
                  stroke="#050B18"
                  strokeWidth={1.4}
                  fontSize={2.8}
                  fontWeight="700"
                  textAnchor={labelRight ? 'start' : 'end'}
                >
                  {num}
                </SvgText>
                <SvgText
                  x={labelRight ? cx + 3.6 : cx - 3.6}
                  y={cy + 1}
                  fill="#EAF2FF"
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

/** Elige entre la planta completa y el acercamiento a las áreas interiores. */
export function VistaSwitch({
  vista, onChange,
}: {
  vista: Vista;
  onChange: (v: Vista) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 7 }}>
      <Chip
        label="Planta"
        icon="map-outline"
        onPress={() => onChange('general')}
        selected={vista === 'general'}
        tone={vista === 'general' ? 'primary' : 'neutral'}
      />
      <Chip
        label="Acercamiento"
        icon="scan-outline"
        onPress={() => onChange('detalle')}
        selected={vista === 'detalle'}
        tone={vista === 'detalle' ? 'primary' : 'neutral'}
      />
    </View>
  );
}
