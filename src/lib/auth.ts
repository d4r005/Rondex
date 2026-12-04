import { Guard, Role } from './types';

/**
 * Identidad del personal.
 *
 * No hay cuentas locales ni contraseñas en el código: los usuarios viven en
 * Supabase Auth y su rol en `profiles`. La app solo traduce el número de
 * empleado al correo interno que usa Auth.
 */

/** Los usuarios del personal viven en Supabase Auth con este correo interno. */
export const STAFF_EMAIL_DOMAIN = 'naf.mx';

export const emailForEmployee = (employeeNo: string) =>
  `empleado.${employeeNo.trim()}@${STAFF_EMAIL_DOMAIN}`;

export const HOME_BY_ROLE: Record<Role, string> = {
  admin: '/panel',
  supervisor: '/panel',
  guardia: '/(tabs)',
};

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'US';

/** El turno no se guarda en `profiles`: se deriva del rol. */
export const shiftForRole = (role: Role) => (role === 'guardia' ? 'Turno' : 'Administración');

export function guardFromProfile(profile: {
  id: string;
  fullName: string;
  employeeNo: string;
  role: Role;
  email?: string;
}): Guard {
  return {
    id: profile.id,
    name: profile.fullName,
    employeeNo: profile.employeeNo,
    role: profile.role,
    shift: shiftForRole(profile.role),
    initials: initialsOf(profile.fullName),
    email: profile.email,
  };
}
