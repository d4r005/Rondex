-- Rondex · usuarios del personal (bootstrap)
--
-- AVISO: este archivo deja el PIN igual al número de empleado, que solo sirve
-- para el primer arranque. Después del primer ingreso, el administrador debe
-- cambiar cada PIN desde la app (Usuarios del sitio → Nuevo PIN). Si vuelves a
-- correr este archivo, los PIN regresan a los valores de aquí.
--
-- Ejecutar DESPUÉS de supabase/schema.sql, en el SQL Editor de Supabase.
-- Es idempotente: se puede correr las veces que haga falta.
--
-- Crea en Supabase Auth a la supervisora y a los guardias, y su fila en
-- `profiles` (que es de donde la app saca el uuid para `scans.guard_id`).
--
-- La app inicia sesión con el número de empleado: el correo interno de cada
-- persona es empleado.<número>@naf.mx y la contraseña es su PIN actual.
-- El administrador conserva su correo real (d4r005@gmail.com).

do $$
declare
  v_site uuid;
  v_user uuid;
  rec    record;
begin
  select id into v_site from sites where code = 'PL-01';

  for rec in
    select * from (values
      ('empleado.0921@naf.mx', '0921', 'Laura Ontiveros',   '0921', 'supervisor'),
      ('empleado.1187@naf.mx', '1187', 'Miguel Ángel Ruiz',  '1187', 'guardia'),
      ('empleado.2201@naf.mx', '2201', 'Ramiro Castañeda',   '2201', 'guardia')
    ) as v(email, pass, full_name, employee_no, role)
  loop
    select id into v_user from auth.users where email = rec.email;

    if v_user is null then
      v_user := gen_random_uuid();

      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data,
        confirmation_token, recovery_token, email_change_token_new, email_change
      ) values (
        '00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
        rec.email, extensions.crypt(rec.pass, extensions.gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', rec.full_name),
        '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id,
        last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), v_user,
        jsonb_build_object('sub', v_user::text, 'email', rec.email, 'email_verified', true),
        'email', v_user::text, now(), now(), now()
      );
    else
      -- Si ya existía, se le deja la contraseña del PIN y confirmado el correo.
      update auth.users
         set encrypted_password = extensions.crypt(rec.pass, extensions.gen_salt('bf')),
             email_confirmed_at  = coalesce(email_confirmed_at, now()),
             updated_at          = now()
       where id = v_user;
    end if;

    insert into profiles (id, full_name, employee_no, role, site_id)
    values (v_user, rec.full_name, rec.employee_no, rec.role, v_site)
    on conflict (id) do update
      set full_name   = excluded.full_name,
          employee_no = excluded.employee_no,
          role        = excluded.role,
          site_id     = excluded.site_id,
          active      = true;
  end loop;

  -- Perfil del administrador (su usuario ya existe en Auth).
  insert into profiles (id, full_name, employee_no, role, site_id)
  select u.id, 'Dario Robles', '0001', 'admin', v_site
    from auth.users u
   where lower(u.email) = 'd4r005@gmail.com'
  on conflict (id) do update
    set role = 'admin', site_id = excluded.site_id, active = true;
end $$;

-- Comprobación rápida: debe listar los cuatro perfiles con su rol.
select p.employee_no, p.full_name, p.role, u.email
  from profiles p join auth.users u on u.id = p.id
 order by p.role, p.employee_no;
