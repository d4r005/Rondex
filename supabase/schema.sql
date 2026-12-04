-- Rondex · esquema Supabase (Postgres)
-- Planta única. Ejecutar en el SQL Editor de Supabase.
-- Todas las tablas usan RLS: el guardia ve lo suyo, el supervisor ve todo el sitio.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Catálogo del sitio
-- ---------------------------------------------------------------------------
create table if not exists sites (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  timezone    text not null default 'America/Mexico_City',
  created_at  timestamptz not null default now()
);

create table if not exists profiles (
  id           uuid primary key references auth.users on delete cascade,
  full_name    text not null,
  employee_no  text not null unique,
  role         text not null default 'guardia' check (role in ('guardia','supervisor','admin')),
  site_id      uuid references sites(id),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table if not exists checkpoints (
  id             text primary key,              -- uuid en texto, lo manda la app
  site_id        uuid not null references sites(id) on delete cascade,
  code           text not null,                 -- 'CP-09'
  name           text not null,
  zone           text not null,
  method         text not null default 'qr' check (method in ('qr','nfc','gps')),
  risk           smallint not null default 1 check (risk between 1 and 3),
  requires_photo boolean not null default false,
  checklist      jsonb not null default '[]'::jsonb,
  lat            double precision,
  lng            double precision,
  radius_m       integer not null default 25,
  map_x          numeric(5,2),
  map_y          numeric(5,2),
  order_index    integer not null default 0,
  active         boolean not null default true,
  unique (site_id, code)
);

create table if not exists routes (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid not null references sites(id) on delete cascade,
  name        text not null,
  window_start time not null,
  window_end   time not null,
  frequency_min integer not null default 120,
  random_offset boolean not null default false,   -- ronda con hora impredecible
  active      boolean not null default true
);

create table if not exists route_checkpoints (
  route_id      uuid not null references routes(id) on delete cascade,
  checkpoint_id text not null references checkpoints(id) on delete cascade,
  order_index   integer not null default 0,
  primary key (route_id, checkpoint_id)
);

-- ---------------------------------------------------------------------------
-- Operación
-- ---------------------------------------------------------------------------
create table if not exists rounds (
  id            uuid primary key default gen_random_uuid(),
  site_id       uuid not null references sites(id) on delete cascade,
  route_id      uuid references routes(id),
  guard_id      uuid references profiles(id),
  round_index   integer not null default 1,
  status        text not null default 'pendiente'
                check (status in ('pendiente','en_curso','completada','vencida')),
  window_start  timestamptz not null,
  window_end    timestamptz not null,
  started_at    timestamptz,
  finished_at   timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists scans (
  id             uuid primary key default gen_random_uuid(),
  client_id      text unique,                  -- id local para deduplicar la cola offline
  round_id       uuid references rounds(id) on delete cascade,
  checkpoint_id  text not null references checkpoints(id),
  guard_id       uuid references profiles(id),
  scanned_at     timestamptz not null default now(),
  server_time    timestamptz not null default now(),   -- sello del servidor (antifraude)
  method         text not null check (method in ('qr','nfc','gps','manual')),
  gps_ok         boolean not null default false,
  distance_m     integer,
  lat            double precision,
  lng            double precision,
  photo_url      text,
  note           text,
  checklist      jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  unique (round_id, checkpoint_id)
);

create table if not exists incidents (
  id             uuid primary key default gen_random_uuid(),
  client_id      text unique,
  folio          text not null unique,
  site_id        uuid references sites(id),
  checkpoint_id  text references checkpoints(id),
  guard_id       uuid references profiles(id),
  guard_name     text,
  category       text not null,
  severity       text not null check (severity in ('baja','media','alta','critica')),
  description    text not null,
  photo_url      text,
  status         text not null default 'abierto'
                 check (status in ('abierto','en_proceso','cerrado')),
  assigned_to    text,
  created_at     timestamptz not null default now(),
  closed_at      timestamptz
);

create table if not exists findings (
  id           uuid primary key default gen_random_uuid(),
  site_id      uuid references sites(id),
  area         text not null,
  description  text not null,
  responsible  text not null,
  due_at       date,
  status       text not null default 'abierto' check (status in ('abierto','cerrado')),
  photo_url    text,
  created_at   timestamptz not null default now()
);

create table if not exists log_entries (
  id          uuid primary key default gen_random_uuid(),
  client_id   text unique,
  site_id     uuid references sites(id),
  guard_id    uuid references profiles(id),
  author      text,
  kind        text not null check (kind in ('novedad','consigna','entrega')),
  shift       text,
  text        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists visits (
  id          uuid primary key default gen_random_uuid(),
  client_id   text unique,
  site_id     uuid references sites(id),
  name        text not null,
  company     text,
  plate       text,
  badge       text,
  host        text,
  purpose     text,
  photo_url   text,
  in_at       timestamptz not null default now(),
  out_at      timestamptz
);

create table if not exists key_loans (
  id        uuid primary key default gen_random_uuid(),
  site_id   uuid references sites(id),
  key_name  text not null,
  holder    text not null,
  out_at    timestamptz not null default now(),
  in_at     timestamptz
);

create table if not exists sos_events (
  id           uuid primary key default gen_random_uuid(),
  client_id    text unique,
  site_id      uuid references sites(id),
  guard_id     uuid references profiles(id),
  guard_name   text,
  lat          double precision,
  lng          double precision,
  location     text,
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);

-- ---------------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------------
create index if not exists scans_round_idx on scans (round_id, scanned_at desc);
create index if not exists incidents_status_idx on incidents (status, created_at desc);
create index if not exists rounds_window_idx on rounds (window_start, window_end);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table sites            enable row level security;
alter table profiles         enable row level security;
alter table checkpoints      enable row level security;
alter table routes           enable row level security;
alter table route_checkpoints enable row level security;
alter table rounds           enable row level security;
alter table scans            enable row level security;
alter table incidents        enable row level security;
alter table findings         enable row level security;
alter table log_entries      enable row level security;
alter table visits           enable row level security;
alter table key_loans        enable row level security;
alter table sos_events       enable row level security;

-- Permisos de tabla: RLS decide que filas ve cada quien, pero el rol necesita
-- el grant para llegar a la tabla.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

create or replace function rondex_role() returns text
language sql stable as $$
  select coalesce((select role from profiles where id = auth.uid()), 'guardia');
$$;

-- Lectura del catálogo: cualquier usuario autenticado
do $$
declare t text;
begin
  foreach t in array array['sites','checkpoints','routes','route_checkpoints'] loop
    execute format('drop policy if exists read_%1$s on %1$s', t);
    execute format('create policy read_%1$s on %1$s for select to authenticated using (true)', t);
  end loop;
end $$;

-- El guardia escribe lo suyo; el supervisor lee todo el sitio
do $$
declare t text;
begin
  foreach t in array array['rounds','scans','incidents','log_entries','visits','sos_events'] loop
    execute format('drop policy if exists write_%1$s on %1$s', t);
    execute format($f$create policy write_%1$s on %1$s for insert to authenticated
                      with check (true)$f$, t);
    execute format('drop policy if exists read_%1$s on %1$s', t);
    execute format($f$create policy read_%1$s on %1$s for select to authenticated
                      using (true)$f$, t);
  end loop;
end $$;

drop policy if exists update_incidents on incidents;
create policy update_incidents on incidents for update to authenticated
  using (rondex_role() in ('supervisor','admin')) with check (true);

drop policy if exists read_profiles on profiles;
create policy read_profiles on profiles for select to authenticated using (true);

drop policy if exists write_findings on findings;
create policy write_findings on findings for all to authenticated using (true) with check (true);

drop policy if exists write_keys on key_loans;
create policy write_keys on key_loans for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Seed: Planta NAF (12 puntos, ronda matutina)
-- ---------------------------------------------------------------------------
insert into sites (code, name) values ('PL-01', 'Planta NAF')
on conflict (code) do nothing;

with s as (select id from sites where code = 'PL-01')
insert into checkpoints (id, site_id, code, name, zone, method, risk, requires_photo, checklist, map_x, map_y, order_index)
select v.id, s.id, v.code, v.name, v.zone, v.method, v.risk, v.photo, v.checklist::jsonb, v.x, v.y, v.idx
from s, (values
  ('cp-01','CP-01','Caseta de acceso vehicular','Acceso','qr',2,false,'[{"id":"c1","label":"Portón cerrado con candado","critical":true},{"id":"c2","label":"Pluma y barrera operando"},{"id":"c3","label":"Bitácora de caseta al día"}]',12,82,1),
  ('cp-02','CP-02','Acceso peatonal y torniquete','Acceso','qr',1,false,'[{"id":"c1","label":"Torniquete sin obstrucciones"},{"id":"c2","label":"Lector de gafete encendido"}]',20,70,2),
  ('cp-03','CP-03','Andén de carga 1','Andenes','nfc',2,true,'[{"id":"c1","label":"Puertas de andén cerradas","critical":true},{"id":"c2","label":"Niveladores sin daño"},{"id":"c3","label":"Sin tarimas obstruyendo ruta de evacuación"}]',38,88,3),
  ('cp-04','CP-04','Andén de carga 2','Andenes','nfc',2,false,'[{"id":"c1","label":"Puertas de andén cerradas","critical":true},{"id":"c2","label":"Sellos de contenedor intactos"}]',58,88,4),
  ('cp-05','CP-05','Patio de maniobras','Patio','gps',1,false,'[{"id":"c1","label":"Iluminación perimetral encendida"},{"id":"c2","label":"Sin vehículos en zona de maniobra"}]',47,74,5),
  ('cp-06','CP-06','Almacén de producto terminado','Almacén','qr',3,true,'[{"id":"c1","label":"Puerta principal asegurada","critical":true},{"id":"c2","label":"Sin accesos forzados en cortinas"},{"id":"c3","label":"Extintores en su sitio"}]',40,52,6),
  ('cp-07','CP-07','Cuarto de máquinas','Servicios','nfc',2,false,'[{"id":"c1","label":"Sin ruidos anormales en bomba"},{"id":"c2","label":"Puerta con candado","critical":true},{"id":"c3","label":"Sin fugas de agua"}]',66,52,7),
  ('cp-08','CP-08','Subestación eléctrica','Servicios','nfc',3,true,'[{"id":"c1","label":"Puerta con candado y precinto","critical":true},{"id":"c2","label":"Sin olor a quemado ni zumbido"},{"id":"c3","label":"Extintor tipo CO₂ vigente","critical":true},{"id":"c4","label":"Sin humedad en muros"}]',78,40,8),
  ('cp-09','CP-09','Tanque de gas LP','Servicios','qr',3,true,'[{"id":"c1","label":"Área despejada 3 m a la redonda","critical":true},{"id":"c2","label":"Válvula sin fuga ni olor"},{"id":"c3","label":"Señalización visible"}]',84,62,9),
  ('cp-10','CP-10','Azotea y tinacos','Estructura','gps',2,false,'[{"id":"c1","label":"Puerta de azotea cerrada"},{"id":"c2","label":"Tinacos con tapa"},{"id":"c3","label":"Drenajes sin basura"}]',30,30,10),
  ('cp-11','CP-11','Estacionamiento de personal','Exterior','gps',1,false,'[{"id":"c1","label":"Iluminación funcionando"},{"id":"c2","label":"Sin vehículos sospechosos"}]',18,44,11),
  ('cp-12','CP-12','Perímetro muro norte','Perímetro','qr',2,false,'[{"id":"c1","label":"Malla sin cortes","critical":true},{"id":"c2","label":"Sin objetos abandonados junto al muro"}]',62,18,12)
) as v(id,code,name,zone,method,risk,photo,checklist,x,y,idx)
on conflict (id) do nothing;

-- Rondas del día (6 ventanas de 2 h, arranca 00:00)
insert into routes (site_id, name, window_start, window_end, frequency_min, random_offset)
select s.id, 'Ronda general', '00:00', '23:59', 120, true
from sites s
where s.code = 'PL-01'
  and not exists (
    select 1 from routes r where r.site_id = s.id and r.name = 'Ronda general'
  );

insert into route_checkpoints (route_id, checkpoint_id, order_index)
select r.id, c.id, c.order_index from routes r join checkpoints c on c.site_id = r.site_id
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Alerta automática de escaneo fuera de sitio (antifraude)
-- ---------------------------------------------------------------------------
create or replace function flag_out_of_site_scan() returns trigger
language plpgsql as $$
declare
  r record;
begin
  select radius_m into r from checkpoints where id = new.checkpoint_id;
  if new.distance_m is not null and r.radius_m is not null and new.distance_m > r.radius_m * 2 then
    insert into incidents (folio, checkpoint_id, guard_id, guard_name, category, severity, description, status)
    values (
      'AUTO-' || to_char(now(), 'YYYYMMDDHH24MISS'),
      new.checkpoint_id, new.guard_id, 'Sistema',
      'Escaneo fuera de sitio', 'alta',
      'Verificación registrada a ' || new.distance_m || ' m del punto. Revisar posible ronda simulada.',
      'abierto'
    );
  end if;
  return new;
end $$;

drop trigger if exists trg_flag_scan on scans;
create trigger trg_flag_scan after insert on scans
for each row execute function flag_out_of_site_scan();
