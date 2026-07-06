-- ==========================================================================
-- Datos de ejemplo — Julio 2026 (2026-07)
-- Ejecutá este archivo DESPUÉS de schema.sql, en el SQL Editor de Supabase.
-- Sirve para ver el planner y el análisis funcionando con datos realistas.
-- Podés borrar todo con:  delete from public.metrics; delete from public.reels;
-- ==========================================================================

insert into public.reels
  (month, week, day, date, order_num, title, category, hook, development,
   cta_video, cta_caption, status, published_ig, published_tiktok, created_by, updated_by)
values
  ('2026-07', 1, 'Lunes',     '2026-07-06', 1, 'El error que arruina tu viaje a la nieve', 'Error',
    'No cometas ESTE error al reservar', 'Mostramos el error típico de reservar sin seguro y cómo evitarlo.',
    'Escribinos antes de reservar', 'Link en bio para asesorarte', 'publicado', true, true, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 1, 'Miércoles', '2026-07-08', 2, 'Debate: ¿Crucero o all inclusive?', 'Debate',
    '¿Team crucero o team resort?', 'Comparamos pros y contras, pedimos opinión en comentarios.',
    'Comentá tu elección', 'Te armamos el presupuesto', 'publicado', true, true, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 1, 'Viernes',   '2026-07-10', 3, 'Storytelling: la luna de miel de Ana y Leo', 'Storytelling',
    'Así fue la luna de miel perfecta', 'Historia real de una pareja que armamos a medida en la Riviera Maya.',
    'Contanos tu historia', 'Empezá a soñar tu viaje', 'publicado', true, false, 'hermano@next.travel', 'agus@next.travel'),

  ('2026-07', 2, 'Lunes',     '2026-07-13', 4, 'Servicio VIP: traslados privados en Europa', 'Servicio VIP',
    'Viajá como VIP por Europa', 'Mostramos el servicio premium de traslados y guías privadas.',
    'Consultá el paquete VIP', 'Cupos limitados', 'publicado', true, true, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 2, 'Miércoles', '2026-07-15', 5, 'Debate: ¿vale la pena la clase ejecutiva?', 'Debate',
    '¿Pagarías el doble por ejecutiva?', 'Debate sobre cuándo conviene y cuándo no.',
    'Decinos tu opinión', 'Te cotizamos ambas', 'publicado', true, true, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 2, 'Viernes',   '2026-07-17', 6, 'Servicio/Venta: paquete a Brasil en oferta', 'Servicio/Venta',
    'Brasil con esta oferta imperdible', 'Presentamos el paquete de temporada con precio y fechas.',
    'Reservá ahora', 'Oferta por tiempo limitado', 'publicado', true, false, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 3, 'Lunes',     '2026-07-20', 7, 'El error de no chequear la visa a tiempo', 'Error',
    'Casi pierde el viaje por ESTO', 'Explicamos plazos de visas y cómo los gestionamos.',
    'Dejanos gestionar tu visa', 'Te avisamos los plazos', 'editado', false, false, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 3, 'Miércoles', '2026-07-22', 8, 'Storytelling: familia recorriendo la Patagonia', 'Storytelling',
    'Una familia, 7 días en Patagonia', 'Historia real, emocional, con foco en la experiencia.',
    'Armá tu viaje familiar', 'Escribinos por DM', 'grabado', false, false, 'agus@next.travel', 'agus@next.travel'),

  ('2026-07', 3, 'Viernes',   '2026-07-24', 9, 'Servicio VIP: asistencia 24/7 en destino', 'Servicio VIP',
    'Nunca estás solo en el viaje', 'Explicamos el servicio de asistencia permanente.',
    'Sumá la asistencia VIP', 'Tranquilidad total', 'guion', false, false, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 4, 'Lunes',     '2026-07-27', 10, 'Debate: ¿temporada alta o baja?', 'Debate',
    '¿Cuándo conviene viajar?', 'Debate con datos de precios por temporada.',
    'Preguntanos por tu destino', 'Te asesoramos gratis', 'idea', false, false, 'hermano@next.travel', 'hermano@next.travel'),

  ('2026-07', 4, 'Miércoles', '2026-07-29', 11, 'Servicio/Venta: escapada de fin de semana', 'Servicio/Venta',
    'Escapate este finde', 'Paquete corto, ideal para desconectar.',
    'Reservá tu escapada', 'Lugares que no fallan', 'idea', false, false, 'agus@next.travel', 'agus@next.travel'),

  ('2026-07', 4, 'Viernes',   '2026-07-31', 12, 'Storytelling: el viaje soñado de jubilados', 'Storytelling',
    'Cumplieron su sueño a los 70', 'Historia inspiradora de un viaje largamente esperado.',
    'Nunca es tarde para viajar', 'Contanos tu sueño', 'idea', false, false, 'hermano@next.travel', 'hermano@next.travel');

-- --- Métricas de ejemplo (Instagram) para las piezas ya publicadas -------
-- Se matchean por título + mes. Solo las 'publicado' tienen métricas reales.
insert into public.metrics (reel_id, platform, month, reach, interactions, followers_gained, raw_source_row)
select r.id, 'ig', '2026-07', m.reach, m.interactions, m.followers, jsonb_build_object('source','seed','title',r.title)
from (values
  ('El error que arruina tu viaje a la nieve',      8200, 690, 41),
  ('Debate: ¿Crucero o all inclusive?',            10400, 980, 63),
  ('Storytelling: la luna de miel de Ana y Leo',    7600, 720, 52),
  ('Servicio VIP: traslados privados en Europa',    5100, 360, 22),
  ('Debate: ¿vale la pena la clase ejecutiva?',     9800, 910, 58),
  ('Servicio/Venta: paquete a Brasil en oferta',    4300, 210, 12)
) as m(title, reach, interactions, followers)
join public.reels r on r.title = m.title and r.month = '2026-07';

-- --- Métricas de ejemplo (TikTok) para un par de piezas ------------------
insert into public.metrics (reel_id, platform, month, reach, interactions, followers_gained, raw_source_row)
select r.id, 'tiktok', '2026-07', m.reach, m.interactions, m.followers, jsonb_build_object('source','seed','title',r.title)
from (values
  ('El error que arruina tu viaje a la nieve',      15200, 1240, 95),
  ('Debate: ¿Crucero o all inclusive?',             18900, 1610, 120),
  ('Debate: ¿vale la pena la clase ejecutiva?',     16400, 1350, 102)
) as m(title, reach, interactions, followers)
join public.reels r on r.title = m.title and r.month = '2026-07';
