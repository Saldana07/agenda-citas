-- =============================================================================
-- Semilla SOLO para desarrollo local (supabase db reset).
-- Usuario de prueba: dueno@demo.test / DemoAgenda2026  (credencial local de prueba)
-- =============================================================================

-- Usuario owner de prueba
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated', 'dueno@demo.test',
  extensions.crypt('DemoAgenda2026', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}', '{"nombre":"Dueño Demo"}',
  now(), now(), '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(),
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  '{"sub":"11111111-1111-4111-8111-111111111111","email":"dueno@demo.test","email_verified":true}',
  'email', now(), now(), now()
);

-- Negocio de ejemplo
insert into public.negocios (id, nombre, slug, zona_horaria, telefono_whatsapp, direccion, politica_cancelacion_horas, antelacion_minima_min)
values (
  '22222222-2222-4222-8222-222222222222',
  'Barbería Demo', 'barberia-demo', 'America/Bogota', '+573001234567',
  'Calle 10 # 20-30, Medellín', 12, 60
);

insert into public.miembros (user_id, negocio_id, rol)
values ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'owner');

-- Profesionales
insert into public.profesionales (id, negocio_id, nombre, bio) values
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222222', 'Andrés Gómez', 'Barbero con 8 años de experiencia en cortes clásicos.'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222222', 'Valentina Ríos', 'Estilista especializada en color y tratamientos.');

-- Servicios
insert into public.servicios (id, negocio_id, nombre, descripcion, duracion_min, precio_cop, buffer_min) values
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222222', 'Corte de cabello', 'Corte con máquina y tijera.', 30, 25000, 5),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222222', 'Barba', 'Perfilado y arreglo de barba con toalla caliente.', 20, 15000, 5),
  ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222222', 'Corte + barba', 'Combo completo.', 50, 35000, 10),
  ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222222', 'Tinte', 'Color completo con productos profesionales.', 90, 80000, 15);

insert into public.profesional_servicios (profesional_id, servicio_id, negocio_id) values
  ('33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222222');

-- Horarios: lunes a viernes 9:00-13:00 y 14:00-18:00; sábado 9:00-14:00.
insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin)
select '22222222-2222-4222-8222-222222222222', p.id, d.dia, h.ini, h.fin
  from (values ('33333333-3333-4333-8333-333333333301'::uuid), ('33333333-3333-4333-8333-333333333302'::uuid)) as p(id)
 cross join generate_series(1, 5) as d(dia)
 cross join (values ('09:00'::time, '13:00'::time), ('14:00'::time, '18:00'::time)) as h(ini, fin);

insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin)
select '22222222-2222-4222-8222-222222222222', p.id, 6, '09:00', '14:00'
  from (values ('33333333-3333-4333-8333-333333333301'::uuid), ('33333333-3333-4333-8333-333333333302'::uuid)) as p(id);

-- =============================================================================
-- Segundo negocio de ejemplo: salón de belleza (mismo dueño de prueba).
-- =============================================================================
insert into public.negocios (id, nombre, slug, tipo, zona_horaria, telefono_whatsapp, direccion, politica_cancelacion_horas, antelacion_minima_min)
values (
  '55555555-5555-4555-8555-555555555555',
  'Salón Demo', 'salon-demo', 'salon_belleza', 'America/Bogota', '+573007654321',
  'Carrera 43A # 1-50, Medellín', 24, 60
);

insert into public.miembros (user_id, negocio_id, rol)
values ('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555555', 'owner');

insert into public.profesionales (id, negocio_id, nombre, bio) values
  ('66666666-6666-4666-8666-666666666601', '55555555-5555-4555-8555-555555555555', 'Camila Restrepo', 'Colorista y especialista en balayage.'),
  ('66666666-6666-4666-8666-666666666602', '55555555-5555-4555-8555-555555555555', 'Daniela Ospina', 'Manicurista y diseño de uñas.');

insert into public.servicios (id, negocio_id, nombre, descripcion, duracion_min, precio_cop, buffer_min) values
  ('77777777-7777-4777-8777-777777777701', '55555555-5555-4555-8555-555555555555', 'Corte y cepillado', 'Lavado, corte y cepillado.', 60, 55000, 10),
  ('77777777-7777-4777-8777-777777777702', '55555555-5555-4555-8555-555555555555', 'Balayage', 'Aclarado a mano alzada con matiz.', 180, 280000, 15),
  ('77777777-7777-4777-8777-777777777703', '55555555-5555-4555-8555-555555555555', 'Manicure semipermanente', 'Limpieza, forma y esmalte semipermanente.', 60, 45000, 10),
  ('77777777-7777-4777-8777-777777777704', '55555555-5555-4555-8555-555555555555', 'Peinado para evento', 'Recogido u ondas para ocasión especial.', 75, 90000, 10);

insert into public.profesional_servicios (profesional_id, servicio_id, negocio_id) values
  ('66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777701', '55555555-5555-4555-8555-555555555555'),
  ('66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777702', '55555555-5555-4555-8555-555555555555'),
  ('66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777704', '55555555-5555-4555-8555-555555555555'),
  ('66666666-6666-4666-8666-666666666602', '77777777-7777-4777-8777-777777777703', '55555555-5555-4555-8555-555555555555');

-- Martes a sábado 9:00-18:00.
insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin)
select '55555555-5555-4555-8555-555555555555', p.id, d.dia, '09:00', '18:00'
  from (values ('66666666-6666-4666-8666-666666666601'::uuid), ('66666666-6666-4666-8666-666666666602'::uuid)) as p(id)
 cross join generate_series(2, 6) as d(dia);
