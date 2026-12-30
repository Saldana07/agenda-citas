-- Pruebas de aislamiento multi-negocio, roles, acceso anónimo e integridad de citas.
begin;
create extension if not exists pgtap with schema extensions;

select plan(32);

-- ---------------------------------------------------------------------------
-- Datos de prueba (como superusuario)
--   Usuarios: 10..01 owner A, 10..02 owner B, 10..03 staff A, 10..04 admin A
--   Negocios: 20..01 A, 20..02 B
--   Profesionales: 40..01 (A, vinculado al staff), 40..02 (A), 40..03 (B)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, instance_id) values
  ('10000000-0000-4000-8000-000000000001', 'owner-a@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('10000000-0000-4000-8000-000000000002', 'owner-b@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('10000000-0000-4000-8000-000000000003', 'staff-a@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('10000000-0000-4000-8000-000000000004', 'admin-a@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000');

insert into public.negocios (id, nombre, slug) values
  ('20000000-0000-4000-8000-000000000001', 'Negocio A', 'negocio-a'),
  ('20000000-0000-4000-8000-000000000002', 'Negocio B', 'negocio-b');

insert into public.miembros (id, user_id, negocio_id, rol) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'owner'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'owner'),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'staff'),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', 'admin');

insert into public.profesionales (id, negocio_id, miembro_id, nombre) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'Staff Uno'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', null, 'Otro Profesional'),
  ('40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', null, 'Profesional B');

insert into public.servicios (id, negocio_id, nombre, duracion_min, precio_cop, buffer_min) values
  ('50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Corte A', 30, 20000, 0),
  ('50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Corte B', 30, 30000, 0);

insert into public.profesional_servicios (profesional_id, servicio_id, negocio_id) values
  ('40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002');

insert into public.clientes (id, negocio_id, nombre, telefono) values
  ('60000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Cliente A', '+573000000001'),
  ('60000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Cliente B', '+573000000002');

insert into public.citas (id, negocio_id, profesional_id, cliente_id, servicio_id, inicio) values
  ('70000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '2030-01-07 15:00+00'),
  ('70000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '2030-01-07 15:00+00'),
  ('70000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', '2030-01-07 15:00+00');

-- 1. RLS activo en todas las tablas del esquema public
select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity),
  0::bigint,
  'RLS está activado en todas las tablas de public'
);

-- ---------------------------------------------------------------------------
-- anon: sin acceso directo a tablas
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok('select * from public.negocios', '42501', null, 'anon no puede leer negocios');
select throws_ok('select * from public.citas', '42501', null, 'anon no puede leer citas');
select throws_ok('select * from public.clientes', '42501', null, 'anon no puede leer clientes');
select throws_ok(
  $$insert into public.clientes (negocio_id, nombre, telefono) values ('20000000-0000-4000-8000-000000000001', 'X', '+573009999999')$$,
  '42501', null, 'anon no puede insertar clientes'
);
select throws_ok(
  $$select public.crear_reserva_publica('negocio-a', null, null, now(), 'X', '+573009999999', null, null, true, repeat('a', 64))$$,
  '42501', null, 'anon no puede ejecutar crear_reserva_publica (solo el servidor)'
);
select isnt(public.obtener_negocio_publico('negocio-a'), null, 'anon sí puede leer el perfil público por RPC');

reset role;

-- ---------------------------------------------------------------------------
-- Owner del negocio A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is((select count(*) from public.negocios), 1::bigint, 'owner A solo ve su negocio');
select is(
  (select count(*) from public.clientes where negocio_id = '20000000-0000-4000-8000-000000000002'),
  0::bigint, 'owner A no ve clientes del negocio B'
);
select is(
  (select count(*) from public.citas where negocio_id = '20000000-0000-4000-8000-000000000002'),
  0::bigint, 'owner A no ve citas del negocio B'
);
select results_eq(
  $$with u as (update public.servicios set precio_cop = 1 where negocio_id = '20000000-0000-4000-8000-000000000002' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'owner A no puede modificar servicios del negocio B'
);
select throws_ok(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio_cop) values ('20000000-0000-4000-8000-000000000002', 'Intruso', 30, 1)$$,
  '42501', null, 'owner A no puede crear servicios en el negocio B'
);
select results_eq(
  $$with d as (delete from public.clientes where negocio_id = '20000000-0000-4000-8000-000000000002' returning 1) select count(*)::int from d$$,
  $$values (0)$$, 'owner A no puede borrar clientes del negocio B'
);
select throws_ok('select * from public.tokens_gestion_cita', '42501', null, 'nadie lee tokens_gestion_cita directamente');
select throws_ok(
  $$insert into public.audit_log (negocio_id, accion, entidad) values ('20000000-0000-4000-8000-000000000001', 'x', 'y')$$,
  '42501', null, 'nadie escribe en audit_log directamente'
);

-- El precio y el fin se calculan en la base de datos, no se aceptan del cliente.
insert into public.citas (id, negocio_id, profesional_id, servicio_id, inicio, fin, precio_cop)
values ('70000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002',
        '50000000-0000-4000-8000-000000000001', '2030-01-07 17:00+00', '2030-01-07 23:00+00', 1);
select is(
  (select precio_cop from public.citas where id = '70000000-0000-4000-8000-000000000010'),
  20000, 'el precio de la cita sale del servicio, no del cliente'
);
select is(
  (select fin from public.citas where id = '70000000-0000-4000-8000-000000000010'),
  '2030-01-07 17:30+00'::timestamptz, 'el fin de la cita = inicio + duración del servicio'
);

-- Citas cruzadas
select throws_ok(
  $$insert into public.citas (negocio_id, profesional_id, servicio_id, inicio) values ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '2030-01-07 17:15+00')$$,
  '23P01', null, 'no se pueden crear dos citas cruzadas del mismo profesional'
);
select lives_ok(
  $$insert into public.citas (negocio_id, profesional_id, servicio_id, inicio) values ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '2030-01-07 17:30+00')$$,
  'una cita que empieza justo cuando termina otra es válida'
);
update public.citas set estado = 'cancelada' where id = '70000000-0000-4000-8000-000000000010';
select lives_ok(
  $$insert into public.citas (negocio_id, profesional_id, servicio_id, inicio) values ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '2030-01-07 17:00+00')$$,
  'una cita cancelada no bloquea el horario'
);
select is(
  (select count(*) from public.audit_log where accion = 'cita.cancelada' and entidad_id = '70000000-0000-4000-8000-000000000010'),
  1::bigint, 'la cancelación queda en audit_log'
);
select throws_ok(
  $$update public.miembros set rol = 'admin' where id = '30000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'el último owner no puede quitarse el rol'
);

reset role;

-- ---------------------------------------------------------------------------
-- Staff del negocio A (vinculado al profesional 40..01)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

select ok((select count(*) from public.citas) >= 2, 'staff ve la agenda completa de su negocio');
select results_eq(
  $$with u as (update public.citas set notas = 'hack' where id = '70000000-0000-4000-8000-000000000002' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'staff no puede editar citas de otro profesional'
);
select results_eq(
  $$with u as (update public.citas set notas = 'ok' where id = '70000000-0000-4000-8000-000000000001' returning 1) select count(*)::int from u$$,
  $$values (1)$$, 'staff sí puede editar sus propias citas'
);
select throws_ok(
  $$update public.citas set profesional_id = '40000000-0000-4000-8000-000000000002', inicio = '2030-01-08 15:00+00' where id = '70000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'staff no puede reasignar su cita a otro profesional'
);
select throws_ok(
  $$insert into public.citas (negocio_id, profesional_id, servicio_id, inicio) values ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '2030-01-09 15:00+00')$$,
  '42501', null, 'staff no puede crear citas para otro profesional'
);
select throws_ok(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio_cop) values ('20000000-0000-4000-8000-000000000001', 'Nuevo', 30, 1)$$,
  '42501', null, 'staff no puede gestionar el catálogo'
);
select results_eq(
  $$with u as (update public.miembros set rol = 'owner' where id = '30000000-0000-4000-8000-000000000003' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'staff no puede cambiarse el rol'
);

reset role;

-- ---------------------------------------------------------------------------
-- Admin del negocio A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}', true);

select throws_ok(
  $$update public.miembros set rol = 'owner' where id = '30000000-0000-4000-8000-000000000003'$$,
  '42501', null, 'admin no puede ascender a nadie a owner'
);
select results_eq(
  $$with u as (update public.miembros set activo = false where id = '30000000-0000-4000-8000-000000000001' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'admin no puede modificar al owner'
);

reset role;

-- ---------------------------------------------------------------------------
-- Owner B no ve la auditoría de A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*) from public.audit_log where negocio_id = '20000000-0000-4000-8000-000000000001'), 0::bigint, 'owner B no ve la auditoría del negocio A');
reset role;

select * from finish();
rollback;
