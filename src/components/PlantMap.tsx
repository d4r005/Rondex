import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Checkpoint } from '../lib/types';
import { C } from '../theme';

type Status = 'ok' | 'pending' | 'late' | 'issue';

const STATUS_COLOR: Record<Status, string> = {
  ok: C.success,
  pending: '#4A5E7E',
  late: C.danger,
  issue: C.warn,
};

/**
 * Plano del sitio con las 5 áreas del formato NAF-GL-EHS-031 y el punto donde
 * se revisa cada renglón: el perímetro por fuera (exterior) y, dentro de la nave,
 * oficinas generales, laboratorio, comedor y planta.
 *
 * Las coordenadas salen del catálogo (`checkpoints.map_x/map_y`, 0-100), así que
 * mover un punto en el administrador lo mueve aquí.
 */
export function PlantMap({
  checkpoints, statusOf, height = 210, selected,
}: {
  checkpoints: Checkpoint[];
  statusOf: (id: string) => Status;
  height?: number;
  selected?: string;
}) {
  // El dibujo es apaisado (100 x 72) para que llene la tarjeta; la y del
  // catálogo viene en 0-100.
  const Y = (v: number) => v * 0.72;

  const areas = [
    { x: 14, y: 15, w: 32, h: 17, es: 'Oficinas Generales', zh: '综合办公室' },
    { x: 50, y: 15, w: 32, h: 17, es: 'Laboratorio', zh: '实验室' },
    { x: 14, y: 38, w: 32, h: 17, es: 'Comedor', zh: '餐厅' },
    { x: 50, y: 38, w: 32, h: 17, es: 'Planta', zh: '车间工厂' },
  ];

  return (
    <View style={{ height, width: '100%' }}>
      <Svg viewBox="0 0 100 72" width="100%" height="100%">
        <Defs>
          <LinearGradient id="nave" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0E1F3B" />
            <Stop offset="1" stopColor="#0A1730" />
          </LinearGradient>
        </Defs>

        {/* Perímetro: todo lo que se revisa por fuera de la nave */}
        <Rect
          x={2} y={2} width={96} height={68} rx={2.5}
          fill="#050E1E" stroke={C.line} strokeWidth={0.6} strokeDasharray="3 2"
        />
        <SvgText x={5} y={6.6} fill={C.mutedSoft} fontSize={2.4} fontWeight="700" letterSpacing={0.3}>
          Perímetro / 周界 · exterior
        </SvgText>

        {/* Nave: lo que se revisa por dentro */}
        <Rect x={10} y={11} width={80} height={52} rx={2} fill="url(#nave)" stroke={C.line} strokeWidth={0.7} />

        {areas.map((a) => (
          <G key={a.es}>
            <Rect
              x={a.x} y={a.y} width={a.w} height={a.h} rx={1.4}
              fill="#0B1A33" stroke={C.lineSoft} strokeWidth={0.55}
            />
            <SvgText x={a.x + 2} y={a.y + 4.6} fill={C.muted} fontSize={2.7} fontWeight="700" letterSpacing={0.2}>
              {a.es}
            </SvgText>
            <SvgText x={a.x + 2} y={a.y + 7.4} fill={C.mutedSoft} fontSize={2.3} fontWeight="700">
              {a.zh}
            </SvgText>
          </G>
        ))}

        {/* Puntos de la ruta, con su número de orden */}
        {checkpoints.map((cp, i) => {
          const st = statusOf(cp.id);
          const color = STATUS_COLOR[st];
          const isSel = selected === cp.id;
          const cx = cp.x;
          const cy = Y(cp.y);
          const labelRight = cx <= 84;
          return (
            <G key={cp.id}>
              <Circle cx={cx} cy={cy} r={isSel ? 4.4 : 3.2} fill={`${color}22`} stroke={color} strokeWidth={0.5} />
              <Circle cx={cx} cy={cy} r={1.5} fill={color} />
              <SvgText
                x={labelRight ? cx + 3.4 : cx - 3.4}
                y={cy + 1}
                fill={C.mutedSoft}
                fontSize={2.3}
                fontWeight="700"
                textAnchor={labelRight ? 'start' : 'end'}
              >
                {String(i + 1).padStart(2, '0')}
              </SvgText>
              {isSel ? (
                <Circle cx={cx} cy={cy} r={6.4} fill="none" stroke={color} strokeWidth={0.35} strokeDasharray="1.2 1.2" />
              ) : null}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
