-- Rondex · posiciones de los puntos sobre el plano real de la planta
-- Ejecutar en el SQL Editor de Supabase. Idempotente.
--
-- El plano es la imagen del sitio (src/lib/plano.ts). x e y van en 0-100 sobre
-- esa imagen: los 6 puntos del perímetro quedan en el borde y los 9 de adentro
-- en su área. Los de adentro son una primera aproximación: en la app,
-- Puntos de la ronda → abrir el punto → tocar el plano, se acomodan donde van.

begin;

with s as (select id from sites where code = 'PL-01'),
v (id, x, y) as (values
  ('cp-01',50,5),
  ('cp-02',4,40),
  ('cp-03',95,12),
  ('cp-04',12,92),
  ('cp-05',95,60),
  ('cp-06',55,95),
  ('cp-07',20,26),
  ('cp-08',30,34),
  ('cp-09',44,26),
  ('cp-10',54,34),
  ('cp-11',20,62),
  ('cp-12',30,70),
  ('cp-13',40,62),
  ('cp-14',66,55),
  ('cp-15',76,62)
)
update checkpoints c
set map_x = v.x,
    map_y = v.y
from s, v
where c.id = v.id
  and c.site_id = s.id;

commit;
