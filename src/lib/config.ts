/**
 * Ajustes de la app.
 *
 * DEMO_AUTOLOGIN: deja la sesión del guardia iniciada al abrir, para poder
 * revisar la app sin capturar credenciales. Ponlo en false para producción.
 */
/**
 * Autologin opcional, solo para capturas o pruebas:
 *   EXPO_PUBLIC_AUTOLOGIN=admin   (Dario, rol admin)
 *   EXPO_PUBLIC_AUTOLOGIN=guard   (guardia de ejemplo)
 * En el build normal queda vacío y la app abre en la pantalla de login.
 */
export const AUTOLOGIN: 'admin' | 'guard' | null =
  process.env.EXPO_PUBLIC_AUTOLOGIN === 'admin'
    ? 'admin'
    : process.env.EXPO_PUBLIC_AUTOLOGIN === 'guard'
      ? 'guard'
      : null;

export const APP_VERSION = '1.0.0';
export const BUILD = 'build 1 · dic 2026';
