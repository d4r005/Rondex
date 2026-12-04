import { ImageSourcePropType } from 'react-native';

/**
 * Planos del sitio.
 *
 * `general` es el dibujo completo de la planta (el mismo del formato de
 * inspección): perímetro, nave, andenes, estacionamiento y, en la esquina
 * interior inferior, las áreas de oficina, laboratorio y comedor.
 *
 * `detalle` es el acercamiento de esas tres áreas, donde están 7 de los 15
 * puntos. No es un recorte del general: es otro dibujo, a otra escala, con el
 * nivel de iluminación de cada área anotado. Por eso cada punto de esas áreas
 * lleva su propia posición en el acercamiento (`DETALLE_POS`).
 *
 * Las dos imágenes viven en `assets/` y no en un servidor: el mapa se ve igual
 * sin señal, que es justo cuando el guardia lo necesita.
 */
export type Plano = {
  /** Imagen (require de Metro, se empaqueta en la app). */
  src: ImageSourcePropType;
  /** Ancho / alto de la imagen, para dibujarla sin deformarla. */
  aspect: number;
  title: string;
  caption: string;
};

export const PLANO_GENERAL: Plano = {
  src: require('../../assets/plano-general.png'),
  aspect: 606 / 444,
  title: 'Planta completa',
  caption: 'Los 15 puntos de la ronda sobre el plano de la planta.',
};

export const PLANO_DETALLE: Plano = {
  src: require('../../assets/plano-detalle-areas.png'),
  aspect: 189 / 366,
  title: 'Oficinas, laboratorio y comedor',
  caption: 'Acercamiento a las áreas interiores: 7 puntos de la ronda.',
};

/**
 * Posición de cada punto dentro del acercamiento, en % del ancho y del alto de
 * esa imagen.
 *
 * El acercamiento es un dibujo aparte, así que la coordenada del plano general
 * no sirve aquí. Se colocan a mano y se ajustan tocando estos números: las
 * franjas del dibujo son, de arriba a abajo, baño, comedor, laboratorio y área
 * de oficina.
 */
export const DETALLE_POS: Record<string, { x: number; y: number }> = {
  // Comedor (franja de en medio)
  'CP-11': { x: 22, y: 44 },
  'CP-12': { x: 30, y: 58 },
  'CP-13': { x: 68, y: 50 },
  // Laboratorio (franja siguiente)
  'CP-09': { x: 32, y: 76 },
  'CP-10': { x: 66, y: 78 },
  // Área de oficina (franja de abajo)
  'CP-07': { x: 28, y: 92 },
  'CP-08': { x: 70, y: 92 },
};
