import { Platform, useWindowDimensions } from 'react-native';

/**
 * Punto de quiebre del sitio de PC.
 *
 * En web con ventana ancha la app usa el armazón de escritorio (barra lateral
 * fija, contenido centrado, tableros en dos columnas). En teléfono o ventana
 * angosta se queda el diseño móvil con pestañas abajo.
 */
export const DESKTOP_BREAKPOINT = 1024;
export const CONTENT_MAX_WIDTH = 1180;

export function useBreakpoint() {
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const wide = isWeb && width >= DESKTOP_BREAKPOINT;
  return { width, isWeb, wide, narrow: width < 560 };
}
