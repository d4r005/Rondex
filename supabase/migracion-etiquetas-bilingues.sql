-- Rondex · etiquetas bilingües de los puntos (español / chino)
-- Ejecutar en el SQL Editor de Supabase. Idempotente: se puede correr dos veces.
--
-- Pone en el catálogo los mismos nombres y áreas que trae el formato
-- NAF-GL-EHS-031, para que el chino salga en la app y en el reporte, no solo en
-- los encabezados del PDF.

begin;

with s as (select id from sites where code = 'PL-01'),
v (id, name, zone) as (values
  ('cp-01','Bardas / Malla ciclónica 围墙 / 铁丝网','Perímetro / 周界'),
  ('cp-02','Iluminación Exterior 外部照明','Perímetro / 周界'),
  ('cp-03','Cuarto de Bomba 水泵房','Perímetro / 周界'),
  ('cp-04','Andenes, gatas y calzas 卸货平台、千斤顶与轮挡','Perímetro / 周界'),
  ('cp-05','Cámaras de CCTV Exterior 室外监控摄像头','Perímetro / 周界'),
  ('cp-06','Puertas de emergencia 应急门','Perímetro / 周界'),
  ('cp-07','Eq. Cómputo 电脑设备','Oficinas Generales / 综合办公室'),
  ('cp-08','Mobiliario 办公家具','Oficinas Generales / 综合办公室'),
  ('cp-09','Eq. Cómputo 电脑设备','Laboratorio / 实验室'),
  ('cp-10','Mobiliario 办公家具','Laboratorio / 实验室'),
  ('cp-11','Mesas 餐桌','Comedor / 餐厅'),
  ('cp-12','Refrigeradores 冰箱','Comedor / 餐厅'),
  ('cp-13','Sillas 餐椅','Comedor / 餐厅'),
  ('cp-14','Salidas de Emergencia Cerradas 应急出口保持关闭','Planta / 车间工厂'),
  ('cp-15','Cortinas 卷帘门','Planta / 车间工厂')
)
update checkpoints c
set name = v.name,
    zone = v.zone
from s, v
where c.id = v.id
  and c.site_id = s.id;

commit;
