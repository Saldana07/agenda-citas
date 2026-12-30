-- Guardar el horario semanal completo de un profesional.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, aud, role, instance_id) values
  ('a0000000-0000-4000-8000-000000000001', 'owner-h@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('a0000000-0000-4000-8000-000000000002', 'staff-h@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('a0000000-0000-4000-8000-000000000003', 'otro-h@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000');
insert into public.negocios (id, nombre, slug) values
  ('b0000000-0000-4000-8000-000000000001', 'Negocio H', 'negocio-h'),
  ('b0000000-0000-4000-8000-000000000002', 'Negocio Otro', 'negocio-otro');
insert into public.miembros (user_id, negocio_id, rol) values
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'owner'),
  ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'staff'),
  ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'owner');
insert into public.profesionales (id, negocio_id, nombre) values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Profesional H');
insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 1, '08:00', '12:00');

-- Dueño: reemplaza la semana completa
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(
  public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001',
    '[{"dia":1,"inicio":"09:00","fin":"13:00"},{"dia":1,"inicio":"14:00","fin":"18:00"},{"dia":6,"inicio":"09:00","fin":"14:00"}]'),
  3, 'el dueño guarda tres franjas'
);
select is(
  (select count(*)::int from public.horarios_laborales where profesional_id = 'c0000000-0000-4000-8000-000000000001'),
  3, 'las franjas anteriores se reemplazaron'
);
select throws_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001',
       '[{"dia":2,"inicio":"09:00","fin":"13:00"},{"dia":2,"inicio":"12:00","fin":"15:00"}]') $$,
  'P0001', 'horarios_cruzados', 'no se aceptan franjas cruzadas el mismo día'
);
select is(
  (select count(*)::int from public.horarios_laborales where profesional_id = 'c0000000-0000-4000-8000-000000000001'),
  3, 'si falla, el horario anterior queda intacto'
);
select throws_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001', '[{"dia":3,"inicio":"18:00","fin":"09:00"}]') $$,
  'P0001', 'datos_invalidos', 'la hora de fin debe ser posterior al inicio'
);
select lives_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001', '[]') $$,
  'una semana vacía (todo cerrado) es válida'
);

-- Staff del mismo negocio: no puede cambiar horarios
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001', '[{"dia":1,"inicio":"09:00","fin":"10:00"}]') $$,
  '42501', null, 'staff no puede guardar horarios'
);

-- Dueño de otro negocio: ni siquiera ve al profesional
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001', '[]') $$,
  'P0001', 'profesional_no_encontrado', 'otro negocio no puede tocar este profesional'
);

-- Intervalo: el cliente ve exactamente las horas elegidas
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001',
       (select jsonb_agg(jsonb_build_object('dia', d, 'inicio', '09:00', 'fin', '10:30')) from generate_series(0, 6) d), 30) $$,
  'el dueño guarda la semana con horas cada 30 min'
);
select is((select intervalo_min::int from public.profesionales where id = 'c0000000-0000-4000-8000-000000000001'), 30, 'el intervalo queda guardado');
select throws_ok(
  $$ select public.guardar_horario_semana('c0000000-0000-4000-8000-000000000001', '[]', 0) $$,
  'P0001', 'datos_invalidos', 'un intervalo inválido se rechaza'
);
reset role;
insert into public.servicios (id, negocio_id, nombre, duracion_min, precio_cop, buffer_min) values
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Corte H', 30, 20000, 0);
insert into public.profesional_servicios (profesional_id, servicio_id, negocio_id) values
  ('c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001');
create temp view horas as
select to_char(d.inicio at time zone 'America/Bogota', 'HH24:MI') as h
  from public.obtener_disponibilidad('negocio-h', 'd0000000-0000-4000-8000-000000000001', null,
       (now() at time zone 'America/Bogota')::date + 7) d;
select is((select string_agg(h, ' ' order by h) from horas), '09:00 09:30 10:00', 'con 30 min no salen las 9:15 ni las 9:45');
update public.profesionales set intervalo_min = null where id = 'c0000000-0000-4000-8000-000000000001';
select is((select count(*)::int from horas), 5, 'sin elegir intervalo se mantiene cada 15 min');
update public.profesionales set intervalo_min = 60 where id = 'c0000000-0000-4000-8000-000000000001';
select is((select string_agg(h, ' ' order by h) from horas), '09:00 10:00', 'cada hora');

select * from finish();
rollback;
