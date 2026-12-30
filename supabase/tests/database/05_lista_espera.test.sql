-- Lista de espera: día lleno → unirse → cancelación → aviso → tomar el turno.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Negocio con 2 turnos de 60 min al día (9:00 y 10:00), sin antelación mínima.
insert into auth.users (id, email, aud, role, instance_id) values
  ('e0000000-0000-4000-8000-000000000001', 'owner-le@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('e0000000-0000-4000-8000-000000000002', 'staff-le@test.local', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000');
insert into public.negocios (id, nombre, slug, zona_horaria, antelacion_minima_min, politica_cancelacion_horas)
values ('e1000000-0000-4000-8000-000000000001', 'Espera Pruebas', 'espera-pruebas', 'America/Bogota', 0, 1);
insert into public.miembros (user_id, negocio_id, rol) values
  ('e0000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'owner'),
  ('e0000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000001', 'staff');
insert into public.profesionales (id, negocio_id, nombre) values
  ('e2000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'Pro Espera');
insert into public.servicios (id, negocio_id, nombre, duracion_min, precio_cop, buffer_min) values
  ('e3000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'Corte', 60, 30000, 0);
insert into public.profesional_servicios (profesional_id, servicio_id, negocio_id) values
  ('e2000000-0000-4000-8000-000000000001', 'e3000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001');
insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin)
select 'e1000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001', d, '09:00', '11:00'
  from generate_series(0, 6) d;

create temp table ctx as
select ((now() at time zone 'America/Bogota')::date + 7) as fecha,
       (((now() at time zone 'America/Bogota')::date + 7)::timestamp + time '09:00') at time zone 'America/Bogota' as nueve,
       (((now() at time zone 'America/Bogota')::date + 7)::timestamp + time '10:00') at time zone 'America/Bogota' as diez;
grant select on ctx to public;

set local role service_role;

-- Se llena el día.
select public.crear_reserva_publica('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null, nueve,
  'Ana Llena', '+573100000001', null, null, true, repeat('a', 64)) from ctx;
select public.crear_reserva_publica('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null, diez,
  'Beto Lleno', '+573100000002', null, null, true, repeat('b', 64)) from ctx;

-- 1
select is(
  (select count(*) from ctx, public.obtener_disponibilidad('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null, ctx.fecha)),
  0::bigint, 'el día quedó lleno'
);

-- 2. Unirse a la lista (franja cualquiera)
select lives_ok(
  $$ select public.unirse_lista_espera('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null,
       (select fecha from ctx), 'cualquiera', 'Carla Espera', '+573100000003', 'carla@test.local', true, repeat('c', 64)) $$,
  'un cliente se une a la lista de espera'
);
-- 3
select throws_ok(
  $$ select public.unirse_lista_espera('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null,
       (select fecha from ctx), 'manana', 'Carla Espera', '+573100000003', null, true, repeat('d', 64)) $$,
  'P0001', 'ya_en_lista_espera', 'no se duplica la misma solicitud'
);
-- 4
select throws_ok(
  $$ select public.unirse_lista_espera('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null,
       (select fecha from ctx), 'cualquiera', 'Sin Permiso', '+573100000009', null, false, repeat('e', 64)) $$,
  'P0001', 'consentimiento_requerido', 'exige autorización de tratamiento de datos'
);
-- 5
select throws_ok(
  $$ select public.unirse_lista_espera('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null,
       (select fecha - 10 from ctx), 'cualquiera', 'Del Pasado', '+573100000008', null, true, repeat('f', 64)) $$,
  'P0001', 'fecha_invalida', 'no se aceptan fechas pasadas'
);
-- Segunda persona, solo en la tarde (no hay turnos de tarde).
select public.unirse_lista_espera('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null,
  (select fecha from ctx), 'tarde', 'Dario Tarde', '+573100000004', null, true, repeat('1', 64));

-- 6
select is((select count(*)::int from public.procesar_huecos_lista_espera()), 0, 'sin cancelaciones no se avisa a nadie');

-- Se cancela la cita de las 10:00 → hueco.
update public.citas set estado = 'cancelada'
 where negocio_id = 'e1000000-0000-4000-8000-000000000001' and inicio = (select diez from ctx);

-- 7
select is((select count(*)::int from public.huecos_liberados where negocio_id = 'e1000000-0000-4000-8000-000000000001'), 1,
  'la cancelación registra un hueco');

create temp table avisos as select * from public.procesar_huecos_lista_espera();
grant select on avisos to public;

-- 8
select is((select count(*)::int from avisos), 1, 'se avisa a una sola persona: la de la franja que encaja');
-- 9
select is((select cliente_nombre from avisos), 'Carla Espera', 'la primera de la lista que cabe en el turno');
-- 10
select is((select estado::text from public.lista_espera e join public.clientes c on c.id = e.cliente_id where c.nombre = 'Carla Espera'),
  'por_avisar', 'queda pendiente de aviso');
-- 11
select is((select estado::text from public.lista_espera e join public.clientes c on c.id = e.cliente_id where c.nombre = 'Dario Tarde'),
  'esperando', 'la de la tarde sigue esperando (no hay turno de tarde)');
-- 12
select is((select count(*)::int from public.huecos_liberados where negocio_id = 'e1000000-0000-4000-8000-000000000001'), 0,
  'el hueco se procesa una sola vez');

select public.registrar_aviso_lista_espera((select entrada_id from avisos), repeat('2', 64));
-- 13
select is((select estado::text from public.lista_espera where id = (select entrada_id from avisos)), 'avisado', 'queda avisada');
-- 14
select is(public.obtener_lista_espera_por_token(repeat('2', 64)) -> 'servicio' ->> 'nombre', 'Corte', 'el enlace del aviso muestra la solicitud');

-- 15. Toma el turno de las 10:00
select is(
  (select (public.tomar_turno_lista_espera(repeat('2', 64), diez, repeat('3', 64)) ->> 'precio_cop')::int from ctx),
  30000, 'el cliente toma el turno liberado'
);
-- 16
select is((select estado::text from public.lista_espera where id = (select entrada_id from avisos)), 'reservado', 'queda reservada');
-- 17
select ok((select cita_id is not null from public.lista_espera where id = (select entrada_id from avisos)), 'queda ligada a la cita');
-- 18
select is(public.obtener_lista_espera_por_token(repeat('2', 64)), null, 'el enlace es de un solo uso');

-- Permisos
reset role;
set local role anon;
-- 19
select throws_ok(
  $$ select public.unirse_lista_espera('espera-pruebas', 'e3000000-0000-4000-8000-000000000001', null,
       (select fecha from ctx), 'cualquiera', 'Anon', '+573100000007', null, true, repeat('9', 64)) $$,
  '42501', null, 'anon no puede llamar la RPC directamente (debe pasar por el servidor)'
);
-- 20
select throws_ok($$ select * from public.lista_espera $$, '42501', null, 'anon no lee la lista de espera');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
-- 21
select throws_ok(
  $$ select public.crear_aviso_lista_espera_panel(
       (select e.id from public.lista_espera e join public.clientes c on c.id = e.cliente_id where c.nombre = 'Dario Tarde'),
       repeat('4', 64)) $$,
  '42501', null, 'staff no puede generar avisos'
);
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
-- 22
select lives_ok(
  $$ select public.crear_aviso_lista_espera_panel(
       (select e.id from public.lista_espera e join public.clientes c on c.id = e.cliente_id where c.nombre = 'Dario Tarde'),
       repeat('5', 64)) $$,
  'el dueño puede generar un aviso desde el panel'
);

select * from finish();
rollback;
