import { Role, Guard } from './types';
import { sha256 } from './hash';

export type Account = Guard & {
  email?: string;
  /** SHA-256 de la contraseña (admin / supervisor) */
  passwordHash?: string;
  /** SHA-256 del PIN de 4 dígitos (guardia) */
  pinHash?: string;
};

/**
 * Cuentas de la app.
 *
 * Las credenciales se guardan como SHA-256, nunca en texto plano: el repo es
 * público. Para cambiarlas, genera el hash y pégalo aquí:
 *
 *   node -e "console.log(require('crypto').createHash('sha256').update('NUEVA_CLAVE').digest('hex'))"
 *
 * Con Supabase configurado, la verificación la hace Supabase Auth y este arreglo
 * solo se usa para resolver el rol del usuario.
 */
export const ACCOUNTS: Account[] = [
  {
    id: 'u-admin',
    name: 'Dario Robles',
    employeeNo: '0001',
    role: 'admin',
    email: 'd4r005@gmail.com',
    passwordHash: 'dd080657906b80be4ea5f3b67af9a02ccf2bc6d9a004d10c1e9bfd42e0cc7754',
    shift: 'Administración',
    initials: 'DR',
  },
  {
    id: 'u-sup',
    name: 'Laura Ontiveros',
    employeeNo: '0921',
    role: 'supervisor',
    email: 'laura.ontiveros@naf.mx',
    passwordHash: '6562439df9de271781d04799a9bff63545429470327fb46770733e812e361804',
    shift: 'Administrativo',
    initials: 'LO',
  },
  {
    id: 'u-guard',
    name: 'Miguel Ángel Ruiz',
    employeeNo: '1187',
    role: 'guardia',
    pinHash: 'ca153fc499ffc25f1118ad5e58ff242584f3b3a285d4d9428615325613633e3e',
    shift: 'Matutino 06:00 – 14:00',
    initials: 'MR',
  },
  {
    id: 'u-guard-2',
    name: 'Ramiro Castañeda',
    employeeNo: '2201',
    role: 'guardia',
    pinHash: 'ca153fc499ffc25f1118ad5e58ff242584f3b3a285d4d9428615325613633e3e',
    shift: 'Nocturno 22:00 – 06:00',
    initials: 'RC',
  },
];

export const GUARD_ACCOUNT = ACCOUNTS[2];
export const ADMIN_ACCOUNT = ACCOUNTS[0];

export const HOME_BY_ROLE: Record<Role, string> = {
  admin: '/panel',
  supervisor: '/panel',
  guardia: '/(tabs)',
};

/** Verifica credenciales locales (sin backend). */
export function verifyLocal(identifier: string, secret: string): Account | null {
  const id = identifier.trim().toLowerCase();
  const pass = secret.trim();

  if (id.includes('@')) {
    const account = ACCOUNTS.find((a) => a.email?.toLowerCase() === id);
    if (!account?.passwordHash) return null;
    return sha256(pass) === account.passwordHash ? account : null;
  }

  const account = ACCOUNTS.find((a) => a.employeeNo === id);
  if (!account?.pinHash) return null;
  return sha256(pass) === account.pinHash ? account : null;
}

export function accountById(id: string): Account | null {
  return ACCOUNTS.find((a) => a.id === id) ?? null;
}
