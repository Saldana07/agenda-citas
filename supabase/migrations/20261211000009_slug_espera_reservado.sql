-- "/espera/<token>" es la página de la lista de espera: ningún negocio puede usar ese slug.
alter table public.negocios add constraint negocios_slug_no_reservado_espera check (slug <> 'espera');
