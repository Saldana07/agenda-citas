begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

select has_column('public', 'negocios', 'tipo', 'negocios tiene columna tipo');
select col_default_is('public', 'negocios', 'tipo', 'barberia'::public.tipo_negocio, 'el tipo por defecto es barbería');

-- Usuario autenticado nuevo
insert into auth.users (id, aud, role, email) values
  ('90000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'tipo@prueba.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ select public.crear_negocio('Salón Prueba', 'salon-prueba', null, 'America/Bogota', 'salon_belleza') $$,
  'se puede crear un salón de belleza'
);
select is(
  (select tipo::text from public.negocios where slug = 'salon-prueba'),
  'salon_belleza',
  'el negocio queda con el tipo elegido'
);
select throws_ok(
  $$ select public.crear_negocio('Spa Prueba', 'spa-prueba', null, 'America/Bogota', 'spa') $$,
  'P0001', 'tipo_no_disponible',
  'los tipos sin vista todavía no se pueden elegir'
);
select lives_ok(
  $$ select public.crear_negocio('Barbería Prueba', 'barberia-prueba') $$,
  'sin tipo se crea como barbería (compatibilidad)'
);

reset role;
select is(
  (public.obtener_negocio_publico('salon-prueba') -> 'negocio' ->> 'tipo'),
  'salon_belleza',
  'la vista pública recibe el tipo'
);

select * from finish();
rollback;
