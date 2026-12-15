-- Un documento por entorno: 1 = producción, 2 = desarrollo (variable DEMO_DOC del servidor).
-- Así un `npm run dev` con otra versión de los datos nunca toca la demo publicada.
-- No borra datos: solo amplía la tabla a 2 filas y añade el parámetro p_doc a las funciones.
alter table public.demo_state drop constraint demo_state_id_check;
alter table public.demo_state add constraint demo_state_id_check check (id in (1, 2));

drop function public.leer_estado(text);
drop function public.version_estado(text);
drop function public.guardar_estado(text, jsonb, integer);

create function public.leer_estado(p_secreto text, p_doc smallint default 1)
returns table (data jsonb, version integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.secreto_ok(p_secreto) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  return query select s.data, s.version from public.demo_state s where s.id = p_doc;
end;
$$;

create function public.version_estado(p_secreto text, p_doc smallint default 1)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v integer;
begin
  if not private.secreto_ok(p_secreto) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  select s.version into v from public.demo_state s where s.id = p_doc;
  return v;
end;
$$;

create function public.guardar_estado(p_secreto text, p_data jsonb, p_version integer, p_doc smallint default 1)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  if not private.secreto_ok(p_secreto) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_version = 0 then
    insert into public.demo_state (id, data, version) values (p_doc, p_data, 1)
    on conflict (id) do nothing
    returning version into v;
  else
    update public.demo_state
       set data = p_data, version = version + 1, updated_at = now()
     where id = p_doc and version = p_version
    returning version into v;
  end if;
  return v;
end;
$$;

revoke all on function public.leer_estado(text, smallint) from public;
revoke all on function public.version_estado(text, smallint) from public;
revoke all on function public.guardar_estado(text, jsonb, integer, smallint) from public;
grant execute on function public.leer_estado(text, smallint) to anon;
grant execute on function public.version_estado(text, smallint) to anon;
grant execute on function public.guardar_estado(text, jsonb, integer, smallint) to anon;
