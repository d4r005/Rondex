import { Role, Staff } from './types';
import { supabase } from './supabase';

/**
 * Gestión de usuarios del sitio (solo administrador).
 *
 * Las altas y bajas las hace la función `admin-usuarios` en Supabase, porque
 * crear cuentas en Auth requiere la llave de servicio y esa llave no puede
 * vivir en la app. Aquí solo se llama a la función con la sesión del
 * administrador.
 */

export type AdminResult<T> = { ok: true; data: T } | { ok: false; error: string };

type ListPayload = { staff?: (Staff & { email?: string | null })[] };
type DeletePayload = { mode?: 'deleted' | 'deactivated'; activity?: number };

async function call<T extends Record<string, unknown>>(
  body: Record<string, unknown>,
): Promise<AdminResult<T>> {
  const sb = supabase();
  if (!sb) return { ok: false, error: 'Sin servidor configurado' };

  const { data, error } = await sb.functions.invoke('admin-usuarios', { body });

  if (error) {
    let message = 'No se pudo contactar la gestión de usuarios. Revisa que la función admin-usuarios esté desplegada en Supabase.';
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const payload = (await context.json()) as { error?: string };
        if (payload?.error) message = payload.error;
      } catch {
        /* la respuesta no era JSON */
      }
    }
    return { ok: false, error: message };
  }

  const payload = (data ?? {}) as T & { error?: string };
  if (payload.error) return { ok: false, error: payload.error };
  return { ok: true, data: payload };
}

export async function listStaff(): Promise<AdminResult<Staff[]>> {
  const res = await call<ListPayload>({ action: 'list' });
  if (!res.ok) return res;
  const staff = (res.data.staff ?? []).map((p) => ({
    id: p.id,
    fullName: p.fullName,
    employeeNo: p.employeeNo,
    role: p.role,
    active: p.active,
    email: p.email ?? undefined,
  }));
  return { ok: true, data: staff };
}

export function createStaff(input: {
  fullName: string;
  employeeNo: string;
  pin: string;
  role: Role;
}): Promise<AdminResult<Record<string, unknown>>> {
  return call({ action: 'create', ...input });
}

export function updateStaff(input: {
  userId: string;
  fullName?: string;
  role?: Role;
}): Promise<AdminResult<Record<string, unknown>>> {
  return call({ action: 'update', ...input });
}

export function setStaffActive(
  userId: string,
  active: boolean,
): Promise<AdminResult<Record<string, unknown>>> {
  return call({ action: 'set-active', userId, active });
}

export function resetStaffPin(
  userId: string,
  pin: string,
): Promise<AdminResult<Record<string, unknown>>> {
  return call({ action: 'reset-pin', userId, pin });
}

export async function deleteStaff(userId: string): Promise<AdminResult<DeletePayload>> {
  return call<DeletePayload>({ action: 'delete', userId });
}
