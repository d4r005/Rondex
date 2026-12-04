-- Rondex · posiciones de los puntos en el plano del sitio
-- Ejecutar en el SQL Editor de Supabase. Idempotente.
--
-- Acomoda los 15 puntos del formato en el plano nuevo: el perímetro por fuera de
-- la nave y, dentro, oficinas generales, laboratorio, comedor y planta.
-- x e y van en 0-100.

begin;

with s as (select id from sites where code = 'PL-01'),
v (id, x, y) as (values
  ('cp-01',50,8),
  ('cp-02',6,20),
  ('cp-03',94,20),
  ('cp-04',6,74),
  ('cp-05',94,74),
  ('cp-06',50,94),
  ('cp-07',23,36),
  ('cp-08',37,40),
  ('cp-09',59,36),
  ('cp-10',73,40),
  ('cp-11',21,66),
  ('cp-12',29,72),
  ('cp-13',39,68),
  ('cp-14',78,68),
  ('cp-15',58,66)
)
update checkpoints c
set map_x = v.x,
    map_y = v.y
from s, v
where c.id = v.id
  and c.site_id = s.id;

commit;
