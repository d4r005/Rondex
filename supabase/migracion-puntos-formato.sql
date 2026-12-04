-- Rondex · migración al catálogo del formato NAF-GL-EHS-031
-- Ejecutar en el SQL Editor de Supabase. Es idempotente: se puede correr dos veces.
--
-- Qué hace:
--   1. Quita los 12 puntos de vigilancia que había (y su lugar en la ruta).
--      Si ya hubiera escaneos o incidentes de esos puntos, el borrado falla y no
--      se pierde nada: primero habría que reasignarlos.
--   2. Deja la ruta como el formato: 6 recorridos de 4 h, de 04:00 a 24:00.
--   3. Carga los 15 renglones del formato en sus 5 áreas.
--   4. Arma el orden de la ruta.

begin;

-- 1. Fuera los puntos anteriores
delete from route_checkpoints;

delete from checkpoints
where site_id = (select id from sites where code = 'PL-01');

-- 2. Ruta del formato: 04:00, 08:00, 12:00, 16:00, 20:00 y 24:00
update routes
set window_start = '04:00',
    window_end = '24:00',
    frequency_min = 240,
    random_offset = false
where site_id = (select id from sites where code = 'PL-01');

insert into routes (site_id, name, window_start, window_end, frequency_min, random_offset)
select s.id, 'Ronda general', '04:00', '24:00', 240, false
from sites s
where s.code = 'PL-01'
  and not exists (select 1 from routes r where r.site_id = s.id);

-- 3. Los 15 puntos del formato (5 áreas)
with s as (select id from sites where code = 'PL-01')
insert into checkpoints (id, site_id, code, name, zone, method, risk, requires_photo, checklist, map_x, map_y, order_index)
select v.id, s.id, v.code, v.name, v.zone, v.method, v.risk, v.photo, v.checklist::jsonb, v.x, v.y, v.idx
from s, (values
  ('cp-01','CP-01','Bardas / Malla ciclónica 围墙 / 铁丝网','Perímetro / 周界','gps',3,false,'[{"id":"c1","label":"Sin cortes, huecos ni daños en la malla","critical":true}]',62,10,1),
  ('cp-02','CP-02','Iluminación Exterior 外部照明','Perímetro / 周界','gps',2,false,'[{"id":"c1","label":"Luminarias encendidas y sin daño"}]',12,14,2),
  ('cp-03','CP-03','Cuarto de Bomba 水泵房','Perímetro / 周界','nfc',3,true,'[{"id":"c1","label":"Bomba sin fugas, ruidos ni alarmas","critical":true}]',80,30,3),
  ('cp-04','CP-04','Andenes, gatas y calzas 卸货平台、千斤顶与轮挡','Perímetro / 周界','qr',2,false,'[{"id":"c1","label":"Andenes, gatas y calzas en su sitio y sin daño"}]',50,90,4),
  ('cp-05','CP-05','Cámaras de CCTV Exterior 室外监控摄像头','Perímetro / 周界','gps',3,false,'[{"id":"c1","label":"Cámaras grabando, enfocadas y sin obstrucción","critical":true}]',30,12,5),
  ('cp-06','CP-06','Puertas de emergencia 应急门','Perímetro / 周界','qr',3,true,'[{"id":"c1","label":"Cerradas, con herraje completo y sin obstrucción","critical":true}]',88,70,6),
  ('cp-07','CP-07','Eq. Cómputo 电脑设备','Oficinas Generales / 综合办公室','qr',1,false,'[{"id":"c1","label":"Equipos completos, encendidos y sin daño"}]',20,40,7),
  ('cp-08','CP-08','Mobiliario 办公家具','Oficinas Generales / 综合办公室','qr',1,false,'[{"id":"c1","label":"Mobiliario completo, limpio y sin daño"}]',26,46,8),
  ('cp-09','CP-09','Eq. Cómputo 电脑设备','Laboratorio / 实验室','qr',2,false,'[{"id":"c1","label":"Equipos completos, encendidos y sin daño"}]',46,34,9),
  ('cp-10','CP-10','Mobiliario 办公家具','Laboratorio / 实验室','qr',1,false,'[{"id":"c1","label":"Mobiliario completo, limpio y sin daño"}]',52,40,10),
  ('cp-11','CP-11','Mesas 餐桌','Comedor / 餐厅','qr',1,false,'[{"id":"c1","label":"Mesas limpias, fijas y sin daño"}]',70,62,11),
  ('cp-12','CP-12','Refrigeradores 冰箱','Comedor / 餐厅','qr',1,false,'[{"id":"c1","label":"Encendidos, limpios y sin fuga"}]',76,68,12),
  ('cp-13','CP-13','Sillas 餐椅','Comedor / 餐厅','qr',1,false,'[{"id":"c1","label":"Sillas completas y sin daño"}]',66,68,13),
  ('cp-14','CP-14','Salidas de Emergencia Cerradas 应急出口保持关闭','Planta / 车间工厂','qr',3,true,'[{"id":"c1","label":"Cerradas y con ruta de evacuación libre","critical":true}]',40,60,14),
  ('cp-15','CP-15','Cortinas 卷帘门','Planta / 车间工厂','qr',2,false,'[{"id":"c1","label":"Cortinas completas, cerradas y operando"}]',56,74,15)
) as v(id,code,name,zone,method,risk,photo,checklist,x,y,idx)
on conflict (id) do nothing;

-- 4. Orden de la ruta
insert into route_checkpoints (route_id, checkpoint_id, order_index)
select r.id, c.id, c.order_index from routes r join checkpoints c on c.site_id = r.site_id
on conflict do nothing;

commit;
