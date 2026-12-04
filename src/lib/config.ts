/**
 * Ajustes de la app.
 *
 * Autologin opcional, solo para capturas o pruebas locales. Necesita las
 * credenciales reales en el entorno; no hay ninguna escrita en el código:
 *
 *   EXPO_PUBLIC_AUTOLOGIN=admin
 *   EXPO_PUBLIC_AUTOLOGIN_USER=d4r005@gmail.com
 *   EXPO_PUBLIC_AUTOLOGIN_PASS=...
 *
 * En el build normal queda vacío y la app abre en la pantalla de login.
 */
export const AUTOLOGIN: boolean = process.env.EXPO_PUBLIC_AUTOLOGIN === 'admin' || process.env.EXPO_PUBLIC_AUTOLOGIN === 'guard';

export const AUTOLOGIN_USER = process.env.EXPO_PUBLIC_AUTOLOGIN_USER ?? '';
export const AUTOLOGIN_PASS = process.env.EXPO_PUBLIC_AUTOLOGIN_PASS ?? '';

export const APP_VERSION = '1.0.0';
export const BUILD = 'build 2 · dic 2026';
