-- Pruebas de las RPC públicas: disponibilidad, reserva, gestión por token.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into public.negocios (id, nombre, slug, zona_horaria, antelacion_minima_min, politica_cancelacion_horas)
values ('20000000-0000-4000-8000-0000000000a1', 'Spa Pruebas', 'spa-pruebas', 'America/Bogota', 0, 24);

insert into public.profesionales (id, negocio_id, nombre) values
  ('40000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000a1', 'Pro Uno');

insert into public.servicios (id, negocio_id, nombre, duracion_min, precio_cop, buffer_min) values
  ('50000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000a1', 'Masaje', 30, 50000, 0);

insert into public.profesional_servicios (profesional_id, servicio_id, negocio_id) values
  ('40000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000a1');

-- Horario 09:00-12:00 todos los días (hora de Bogotá).
insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin)
select '20000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a1', d, '09:00', '12:00'
  from generate_series(0, 6) d;

-- Contexto: una fecha 7 días en el futuro (hora local del negocio).
create temp table ctx as
select ((now() at time zone 'America/Bogota')::date + 7) as fecha;
grant select on ctx to public;

create temp view slots as
select d.* from ctx, public.obtener_disponibilidad('spa-pruebas', '50000000-0000-4000-8000-0000000000a1', null, ctx.fecha) d;
grant select on slots to public;

-- 1
select is(
  pg_get_function_result('public.obtener_disponibilidad(text,uuid,uuid,date)'::regprocedure),
  'TABLE(inicio timestamp with time zone, fin timestamp with time zone, profesional_id uuid)',
  'obtener_disponibilidad solo expone inicio, fin y profesional'
);

-- 2. 09:00 .. 11:30 cada 15 min = 11 slots
select is((select count(*) from slots), 11::bigint, 'día completo: 11 horarios de 30 min entre 9:00 y 12:00');

-- 3. Fecha pasada: sin horarios
select is(
  (select count(*) from ctx, public.obtener_disponibilidad('spa-pruebas', '50000000-0000-4000-8000-0000000000a1', null, ctx.fecha - 30)),
  0::bigint, 'fechas pasadas no tienen horarios'
);

-- 4. Slug inexistente: sin horarios
select is(
  (select count(*) from ctx, public.obtener_disponibilidad('no-existe', '50000000-0000-4000-8000-0000000000a1', null, ctx.fecha)),
  0::bigint, 'negocio inexistente no tiene horarios'
);

set local role service_role;

-- 5. Reserva válida a las 10:00
select is(
  (select (public.crear_reserva_publica(
     'spa-pruebas', '50000000-0000-4000-8000-0000000000a1', null,
     ((ctx.fecha + time '10:00') at time zone 'America/Bogota'),
     'Laura Pérez', '+573001112233', 'laura@example.com', null, true,
     encode(extensions.digest('token-1', 'sha256'), 'hex')
   ) ->> 'precio_cop')::int from ctx),
  50000, 'la reserva pública se crea con el precio del servicio'
);

-- 6. 9:45, 10:00 y 10:15 dejan de estar disponibles; 9:30 y 10:30 siguen (bordes exactos)
select is((select count(*) from slots), 8::bigint, 'la cita ocupa solo los horarios que se cruzan');
select ok(
  exists (select 1 from slots, ctx where inicio = (ctx.fecha + time '09:30') at time zone 'America/Bogota')
  and exists (select 1 from slots, ctx where inicio = (ctx.fecha + time '10:30') at time zone 'America/Bogota'),
  'los horarios adyacentes (terminar 10:00 / empezar 10:30) siguen libres'
);

-- 7. Mismo horario otra vez
select throws_ok(
  $$select public.crear_reserva_publica('spa-pruebas', '50000000-0000-4000-8000-0000000000a1', null,
      ((ctx.fecha + time '10:00') at time zone 'America/Bogota'), 'Otra Persona', '+573004445566', null, null, true,
      encode(extensions.digest('token-2', 'sha256'), 'hex')) from ctx$$,
  'P0001', 'horario_no_disponible', 'no se puede reservar un horario ocupado'
);

-- 8. Sin consentimiento de datos
select throws_ok(
  $$select public.crear_reserva_publica('spa-pruebas', '50000000-0000-4000-8000-0000000000a1', null,
      ((ctx.fecha + time '11:00') at time zone 'America/Bogota'), 'Sin Consentimiento', '+573007778899', null, null, false,
      encode(extensions.digest('token-3', 'sha256'), 'hex')) from ctx$$,
  'P0001', 'consentimiento_requerido', 'la autorización de tratamiento de datos es obligatoria'
);

-- 9. El mismo teléfono reutiliza el cliente sin sobrescribir su nombre
select public.crear_reserva_publica('spa-pruebas', '50000000-0000-4000-8000-0000000000a1', null,
  ((ctx.fecha + time '11:00') at time zone 'America/Bogota'), 'Nombre Falso', '+573001112233', null, null, true,
  encode(extensions.digest('token-4', 'sha256'), 'hex')) from ctx;
select results_eq(
  $$select count(*)::int, min(nombre) from public.clientes where negocio_id = '20000000-0000-4000-8000-0000000000a1'$$,
  $$values (1, 'Laura Pérez')$$,
  'el cliente se reutiliza por teléfono y su nombre no se sobrescribe desde el formulario público'
);

-- 10. Ver cita por token
select is(
  public.obtener_cita_por_token(encode(extensions.digest('token-1', 'sha256'), 'hex')) ->> 'cliente_nombre',
  'Laura Pérez', 'el token permite ver la cita'
);
select is(
  public.obtener_cita_por_token(encode(extensions.digest('token-falso', 'sha256'), 'hex')),
  null, 'un token desconocido no devuelve nada'
);

-- 11. Cancelar por token y un solo uso
select is(
  public.cancelar_cita_por_token(encode(extensions.digest('token-1', 'sha256'), 'hex')) ->> 'estado',
  'cancelada', 'el cliente puede cancelar con su token'
);
select throws_ok(
  $$select public.cancelar_cita_por_token(encode(extensions.digest('token-1', 'sha256'), 'hex'))$$,
  'P0001', 'token_invalido', 'el token es de un solo uso'
);

reset role;

-- 12. Política de cancelación: con 30 días de política, la cita del día +7 no se puede cancelar
update public.negocios set politica_cancelacion_horas = 720 where id = '20000000-0000-4000-8000-0000000000a1';
set local role service_role;
select throws_ok(
  $$select public.cancelar_cita_por_token(encode(extensions.digest('token-4', 'sha256'), 'hex'))$$,
  'P0001', 'fuera_de_politica', 'se respeta politica_cancelacion_horas'
);
reset role;

-- 13. Un bloqueo parte el día (10:30-11:00): quita 10:15, 10:30 y 10:45
insert into public.bloqueos (negocio_id, profesional_id, inicio, fin, motivo)
select '20000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a1',
       (ctx.fecha + time '10:30') at time zone 'America/Bogota',
       (ctx.fecha + time '11:00') at time zone 'America/Bogota', 'Almuerzo'
  from ctx;
-- Libres: 9:00 9:15 9:30 9:45 10:00 (la de 10:00 se canceló) y 11:30; la cita de 11:00 ocupa 10:45-11:15
select is((select count(*) from slots), 6::bigint, 'los bloqueos parten el día correctamente');

-- 14. anon no puede gestionar por token
set local role anon;
select throws_ok(
  $$select public.obtener_cita_por_token(repeat('a', 64))$$,
  '42501', null, 'anon no puede invocar las RPC de gestión por token directamente'
);
reset role;

select * from finish();
rollback;
