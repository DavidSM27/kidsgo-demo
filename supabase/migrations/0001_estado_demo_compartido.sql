-- Estado compartido de la demo KidsGo: un único documento JSON con versión.
-- Nadie accede a la tabla directamente: solo las funciones leer_estado / version_estado /
-- guardar_estado, que exigen el secreto del servidor (DEMO_DB_SECRET).
-- En la base de datos solo se guarda la huella SHA-256 del secreto.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.config (clave text primary key, valor text not null);
-- Sustituye <sha256-hex-de-DEMO_DB_SECRET> por la huella real al crear el proyecto:
--   node -e "console.log(require('crypto').createHash('sha256').update(process.env.DEMO_DB_SECRET).digest('hex'))"
insert into private.config (clave, valor) values ('secreto_hash', '<sha256-hex-de-DEMO_DB_SECRET>');

create table public.demo_state (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.demo_state enable row level security;
revoke all on table public.demo_state from public, anon, authenticated;

create function private.secreto_ok(p_secreto text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.config
    where clave = 'secreto_hash'
      and valor = encode(extensions.digest(coalesce(p_secreto, ''), 'sha256'), 'hex')
  );
$$;
revoke all on function private.secreto_ok(text) from public, anon, authenticated;

create function public.leer_estado(p_secreto text)
returns table (data jsonb, version integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.secreto_ok(p_secreto) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  return query select s.data, s.version from public.demo_state s where s.id = 1;
end;
$$;

create function public.version_estado(p_secreto text)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v integer;
begin
  if not private.secreto_ok(p_secreto) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  select s.version into v from public.demo_state s where s.id = 1;
  return v;
end;
$$;

-- Guardado optimista: p_version es la versión leída (0 si no existía).
-- Devuelve la nueva versión, o null si otro dispositivo guardó antes (conflicto).
create function public.guardar_estado(p_secreto text, p_data jsonb, p_version integer)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  if not private.secreto_ok(p_secreto) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_version = 0 then
    insert into public.demo_state (id, data, version) values (1, p_data, 1)
    on conflict (id) do nothing
    returning version into v;
  else
    update public.demo_state
       set data = p_data, version = version + 1, updated_at = now()
     where id = 1 and version = p_version
    returning version into v;
  end if;
  return v;
end;
$$;

revoke all on function public.leer_estado(text) from public;
revoke all on function public.version_estado(text) from public;
revoke all on function public.guardar_estado(text, jsonb, integer) from public;
grant execute on function public.leer_estado(text) to anon;
grant execute on function public.version_estado(text) to anon;
grant execute on function public.guardar_estado(text, jsonb, integer) to anon;
