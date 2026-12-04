// Rondex · alta, baja y PIN de los usuarios del sitio.
//
// Solo el administrador puede llamarla: la función valida el JWT del que
// invoca y comprueba en `profiles` que su rol sea 'admin'. Las credenciales
// del personal se crean en Supabase Auth con el correo interno
// `empleado.<número>@naf.mx` y el PIN como contraseña, así el guardia entra
// con número de empleado + PIN.
//
// Desplegar con:
//   supabase functions deploy admin-usuarios
// (la llave de servicio la inyecta Supabase; nunca vive en la app)

import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

const STAFF_DOMAIN = 'naf.mx';
const emailFor = (employeeNo: string) => `empleado.${employeeNo}@${STAFF_DOMAIN}`;

type Role = 'guardia' | 'supervisor' | 'admin';

const asRole = (value: unknown): Role =>
  value === 'admin' || value === 'supervisor' ? value : 'guardia';

type Body = {
  action?: string;
  userId?: string;
  fullName?: string;
  employeeNo?: string;
  pin?: string;
  role?: string;
  active?: boolean;
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) return json({ error: 'Función sin configurar' }, 500);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Falta la sesión del usuario' }, 401);

  const asUser = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: authData, error: authError } = await asUser.auth.getUser();
  if (authError || !authData.user) return json({ error: 'Sesión inválida' }, 401);

  const admin: SupabaseClient = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: me } = await admin
    .from('profiles')
    .select('id,role,site_id,active')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (!me || me.role !== 'admin' || me.active === false) {
    return json({ error: 'Solo el administrador puede gestionar usuarios' }, 403);
  }

  // El perfil del administrador puede no traer sitio: se usa PL-01 por defecto.
  let siteId: string | null = me.site_id ?? null;
  if (!siteId) {
    const { data: site } = await admin.from('sites').select('id').eq('code', 'PL-01').maybeSingle();
    siteId = site?.id ?? null;
  }

  const body = (await req.json().catch(() => ({}))) as Body;
  const action = String(body.action ?? '');

  /* ------------------------------- listar ------------------------------- */
  if (action === 'list') {
    const { data: profiles, error } = await admin
      .from('profiles')
      .select('id,full_name,employee_no,role,active,site_id')
      .eq('site_id', siteId)
      .order('full_name', { ascending: true });
    if (error) return json({ error: error.message }, 400);

    const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const emailById = new Map<string, string>();
    (users?.users ?? []).forEach((u) => {
      if (u.email) emailById.set(u.id, u.email);
    });

    return json({
      ok: true,
      staff: (profiles ?? []).map((p) => ({
        id: String(p.id),
        fullName: String(p.full_name ?? 'Usuario'),
        employeeNo: String(p.employee_no ?? '—'),
        role: asRole(p.role),
        active: p.active !== false,
        email: emailById.get(String(p.id)) ?? null,
      })),
    });
  }

  /* --------------------------------- alta -------------------------------- */
  if (action === 'create') {
    const fullName = String(body.fullName ?? '').trim();
    const employeeNo = String(body.employeeNo ?? '').trim();
    const pin = String(body.pin ?? '').trim();
    const role = asRole(body.role);

    if (fullName.length < 3) return json({ error: 'Escribe el nombre completo' }, 400);
    if (!/^\d{3,10}$/.test(employeeNo)) {
      return json({ error: 'El número de empleado debe tener entre 3 y 10 dígitos' }, 400);
    }
    if (pin.length < 6) return json({ error: 'El PIN debe tener al menos 6 caracteres' }, 400);

    const email = emailFor(employeeNo);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: pin,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createError || !created.user) {
      const message = /already|registered|exists/i.test(createError?.message ?? '')
        ? 'Ya existe un usuario con ese número de empleado'
        : createError?.message ?? 'No se pudo crear el usuario';
      return json({ error: message }, 400);
    }

    const { error: profileError } = await admin.from('profiles').upsert(
      {
        id: created.user.id,
        full_name: fullName,
        employee_no: employeeNo,
        role,
        site_id: siteId,
        active: true,
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      await admin.auth.admin.deleteUser(created.user.id).catch(() => undefined);
      const message = profileError.code === '23505'
        ? 'Ese número de empleado ya está en uso'
        : profileError.message;
      return json({ error: message }, 400);
    }

    return json({ ok: true, id: created.user.id });
  }

  /* ------------------------- cambios sobre un usuario --------------------- */
  const userId = String(body.userId ?? '').trim();
  if (!userId) return json({ error: 'Falta el usuario' }, 400);
  if (userId === me.id && action !== 'reset-pin') {
    return json({ error: 'No puedes cambiar tu propio acceso desde aquí' }, 400);
  }

  if (action === 'reset-pin') {
    const pin = String(body.pin ?? '').trim();
    if (pin.length < 6) return json({ error: 'El PIN debe tener al menos 6 caracteres' }, 400);
    const { error } = await admin.auth.admin.updateUserById(userId, { password: pin });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === 'update') {
    const patch: Record<string, unknown> = {};
    if (body.fullName) patch.full_name = String(body.fullName).trim();
    if (body.role) patch.role = asRole(body.role);
    if (!Object.keys(patch).length) return json({ error: 'Nada que actualizar' }, 400);
    const { error } = await admin.from('profiles').update(patch).eq('id', userId);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === 'set-active') {
    const active = body.active !== false;
    const { error } = await admin.from('profiles').update({ active }).eq('id', userId);
    if (error) return json({ error: error.message }, 400);
    // Además del perfil, se bloquea el inicio de sesión en Auth.
    await admin.auth.admin
      .updateUserById(userId, { ban_duration: active ? 'none' : '876000h' })
      .catch(() => undefined);
    return json({ ok: true, active });
  }

  /* --------------------------------- baja -------------------------------- */
  if (action === 'delete') {
    const [scans, incidents, rounds, logs, sos] = await Promise.all([
      admin.from('scans').select('id', { count: 'exact', head: true }).eq('guard_id', userId),
      admin.from('incidents').select('id', { count: 'exact', head: true }).eq('guard_id', userId),
      admin.from('rounds').select('id', { count: 'exact', head: true }).eq('guard_id', userId),
      admin.from('log_entries').select('id', { count: 'exact', head: true }).eq('guard_id', userId),
      admin.from('sos_events').select('id', { count: 'exact', head: true }).eq('guard_id', userId),
    ]);

    const activity =
      (scans.count ?? 0) + (incidents.count ?? 0) + (rounds.count ?? 0) + (logs.count ?? 0) + (sos.count ?? 0);

    // Con historial no se borra: se desactiva para no romper rondas, escaneos
    // ni reportes que ya lo referencian.
    if (activity > 0) {
      const { error } = await admin.from('profiles').update({ active: false }).eq('id', userId);
      if (error) return json({ error: error.message }, 400);
      await admin.auth.admin
        .updateUserById(userId, { ban_duration: '876000h' })
        .catch(() => undefined);
      return json({ ok: true, mode: 'deactivated', activity });
    }

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true, mode: 'deleted', activity: 0 });
  }

  return json({ error: `Acción desconocida: ${action}` }, 400);
});
