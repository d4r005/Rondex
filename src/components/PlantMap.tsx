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

export function PlantMap({
  checkpoints, statusOf, height = 210, selected,
}: {
  checkpoints: Checkpoint[];
  statusOf: (id: string) => Status;
  height?: number;
  selected?: string;
}) {
  return (
    <View style={{ height, width: '100%' }}>
      <Svg viewBox="0 0 100 100" width="100%" height="100%">
        <Defs>
          <LinearGradient id="nave" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0E1F3B" />
            <Stop offset="1" stopColor="#0A1730" />
          </LinearGradient>
        </Defs>

        {/* Perímetro */}
        <Rect x={3} y={10} width={94} height={86} rx={2} fill="#050E1E" stroke={C.line} strokeWidth={0.6} strokeDasharray="3 2" />
        <SvgText x={6} y={8} fill={C.mutedSoft} fontSize={2.6} fontWeight="700" letterSpacing={0.4}>
          MURO NORTE
        </SvgText>

        {/* Nave principal */}
        <Rect x={26} y={36} width={46} height={34} rx={1.6} fill="url(#nave)" stroke={C.line} strokeWidth={0.6} />
        <SvgText x={29} y={41} fill={C.muted} fontSize={2.8} fontWeight="700" letterSpacing={0.3}>ALMACÉN PT</SvgText>
        <Rect x={63} y={45} width={7} height={16} rx={1} fill="#0B1A33" stroke={C.lineSoft} strokeWidth={0.5} />
        <SvgText x={64.2} y={53} fill={C.mutedSoft} fontSize={1.9} fontWeight="700" transform="rotate(-90 64.2 53)">MÁQUINAS</SvgText>

        {/* Andenes */}
        <Rect x={32} y={80} width={34} height={10} rx={1.2} fill="#0B1A33" stroke={C.line} strokeWidth={0.6} />
        <SvgText x={34} y={86.4} fill={C.muted} fontSize={2.4} fontWeight="700">ANDENES</SvgText>

        {/* Patio */}
        <Rect x={34} y={71} width={36} height={7.5} rx={1} fill="#08152A" stroke={C.lineSoft} strokeWidth={0.5} />
        <SvgText x={35.5} y={75.8} fill={C.mutedSoft} fontSize={2.1} fontWeight="700">PATIO DE MANIOBRAS</SvgText>

        {/* Caseta y acceso */}
        <Rect x={7} y={77} width={13} height={10} rx={1.2} fill="#0B1A33" stroke={C.primaryLine} strokeWidth={0.7} />
        <SvgText x={8.6} y={83.4} fill={C.primary} fontSize={2.2} fontWeight="700">CASETA</SvgText>
        <Rect x={14} y={64} width={11} height={6} rx={1} fill="#08152A" stroke={C.lineSoft} strokeWidth={0.5} />

        {/* Estacionamiento */}
        <Rect x={8} y={36} width={14} height={18} rx={1} fill="#08152A" stroke={C.lineSoft} strokeWidth={0.5} />
        <SvgText x={9.4} y={46} fill={C.mutedSoft} fontSize={1.9} fontWeight="700" transform="rotate(-90 9.4 46)">ESTACIONAMIENTO</SvgText>

        {/* Azotea */}
        <Rect x={23} y={23} width={16} height={10} rx={1} fill="#071226" stroke={C.lineSoft} strokeWidth={0.5} strokeDasharray="2 1.5" />
        <SvgText x={24.5} y={29} fill={C.mutedSoft} fontSize={2} fontWeight="700">AZOTEA</SvgText>

        {/* Subestación y gas */}
        <Rect x={74} y={33} width={12} height={10} rx={1} fill="#1A1206" stroke="rgba(245,165,36,0.45)" strokeWidth={0.6} />
        <SvgText x={75.2} y={39} fill={C.warn} fontSize={1.9} fontWeight="700">SUBEST.</SvgText>
        <Rect x={77} y={55} width={11} height={11} rx={5.5} fill="#1A1206" stroke="rgba(245,165,36,0.45)" strokeWidth={0.6} />
        <SvgText x={78.4} y={61.6} fill={C.warn} fontSize={1.9} fontWeight="700">GAS LP</SvgText>

        {/* Puntos de ronda */}
        {checkpoints.map((cp) => {
          const st = statusOf(cp.id);
          const color = STATUS_COLOR[st];
          const isSel = selected === cp.id;
          return (
            <G key={cp.id}>
              <Circle cx={cp.x} cy={cp.y} r={isSel ? 4.6 : 3.4} fill={`${color}22`} stroke={color} strokeWidth={0.5} />
              <Circle cx={cp.x} cy={cp.y} r={1.6} fill={color} />
              {isSel ? <Circle cx={cp.x} cy={cp.y} r={6.6} fill="none" stroke={color} strokeWidth={0.35} strokeDasharray="1.2 1.2" /> : null}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
