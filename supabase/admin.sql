-- Rondex · administración de usuarios
--
-- Ejecutar una vez en el SQL Editor de Supabase, después de schema.sql.
-- Es idempotente.
--
-- Las altas y bajas las hace la función `admin-usuarios` con la llave de
-- servicio (por eso puede crear cuentas en Auth). Este archivo deja además
-- las políticas para que el rol admin pueda mantener `profiles` desde SQL o
-- desde cualquier herramienta con la sesión del administrador.
--
-- Desplegar la función:
--   supabase functions deploy admin-usuarios

-- ---------------------------------------------------------------------------
-- ¿El usuario de la sesión es administrador?
-- SECURITY DEFINER para que la consulta a profiles no vuelva a disparar RLS
-- (si no, la política se llamaría a sí misma).
-- ---------------------------------------------------------------------------
create or replace function rondex_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'admin' and active from profiles where id = auth.uid()), false);
$$;

grant execute on function rondex_is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- El administrador mantiene los perfiles del sitio
-- ---------------------------------------------------------------------------
drop policy if exists admin_manage_profiles on profiles;
create policy admin_manage_profiles on profiles
  for all to authenticated
  using (rondex_is_admin())
  with check (rondex_is_admin());

-- El resto del personal solo ve los perfiles (lo necesita el panel para
-- mostrar el cumplimiento por guardia). No puede modificarlos.
drop policy if exists read_profiles on profiles;
create policy read_profiles on profiles
  for select to authenticated using (true);


-- ---------------------------------------------------------------------------
-- checkpoints.id se quedó sin default: el alta de puntos fallaba con
-- "null value in column id". Se agrega el default de uuid.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'checkpoints'
      and column_name = 'id' and data_type = 'uuid' and column_default is null
  ) then
    alter table public.checkpoints alter column id set default gen_random_uuid();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- El administrador mantiene los puntos de la ronda
-- ---------------------------------------------------------------------------
-- Las tablas de puntos solo tenían política de lectura: sin esto el alta y la
-- baja de puntos fallaban con 403 desde la app.
drop policy if exists admin_manage_checkpoints on checkpoints;
create policy admin_manage_checkpoints on checkpoints
  for all to authenticated
  using (rondex_is_admin())
  with check (rondex_is_admin());

drop policy if exists admin_manage_route_checkpoints on route_checkpoints;
create policy admin_manage_route_checkpoints on route_checkpoints
  for all to authenticated
  using (rondex_is_admin())
  with check (rondex_is_admin());

-- ---------------------------------------------------------------------------
-- La función admin-usuarios trabaja con la llave de servicio
-- ---------------------------------------------------------------------------
-- En este proyecto las tablas solo tenían GRANT para `authenticated`; sin esto
-- la función recibe "permission denied for table profiles". service_role ya
-- ignora RLS, solo le faltaban los privilegios de tabla.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- ---------------------------------------------------------------------------
-- Comprobación: lista el personal con su rol y si está activo
-- ---------------------------------------------------------------------------
select p.employee_no, p.full_name, p.role, p.active, u.email
  from profiles p
  join auth.users u on u.id = p.id
 order by p.role, p.employee_no;
