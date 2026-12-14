-- Paso 4, lado del cliente: cuenta de cliente + reservas de citas
-- No toca ninguna tabla ni dato existente. Jazmin Center no usa nada de esto.

-- 1) Perfil de cliente Kata (unificado, para todo negocio self-service)
create table if not exists public.clientes_kata (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  apellido text,
  correo text,
  telefono text,
  cumpleanos date,
  creado timestamptz not null default now()
);
alter table public.clientes_kata enable row level security;

-- 2) Citas
create table if not exists public.citas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  servicio_id uuid not null references public.servicios(id) on delete cascade,
  colaborador_id uuid references public.colaboradores(id) on delete set null,
  cliente_id uuid not null references public.clientes_kata(id) on delete cascade,
  fecha date not null,
  hora_inicio time not null,
  hora_fin time not null,
  estado text not null default 'confirmada' check (estado in ('confirmada','cancelada','completada')),
  creado timestamptz not null default now()
);
alter table public.citas enable row level security;
create index if not exists citas_negocio_fecha_idx on public.citas (negocio_id, fecha);
create index if not exists citas_colaborador_fecha_idx on public.citas (colaborador_id, fecha);

-- Ni clientes_kata ni citas tienen políticas directas: todo pasa por funciones.

-- 3) Info pública para armar la pantalla de reserva (sin autenticación)
create or replace function public.agenda_publica(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_neg record;
  v_result jsonb;
begin
  select id, nombre, eslogan, tipo_menu, config
  into v_neg
  from negocios
  where slug = p_slug;

  if v_neg is null then
    raise exception 'negocio_no_encontrado';
  end if;

  select jsonb_build_object(
    'nombre', v_neg.nombre,
    'eslogan', v_neg.eslogan,
    'tipo_menu', v_neg.tipo_menu,
    'color', v_neg.config->'color',
    'logo', v_neg.config->'logo',
    'horario', v_neg.config->'horario',
    'servicios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'nombre', s.nombre, 'precio', s.precio,
        'duracion_min', s.duracion_min, 'categoria', s.categoria, 'modalidad', s.modalidad
      ) order by s.orden)
      from servicios s where s.negocio_id = v_neg.id and s.activo
    ), '[]'::jsonb),
    'colaboradores', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre,
        'servicios', coalesce((select jsonb_agg(cs.servicio_id) from colaborador_servicios cs where cs.colaborador_id = c.id), '[]'::jsonb)
      ))
      from colaboradores c where c.negocio_id = v_neg.id and c.activo
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
grant execute on function public.agenda_publica(text) to anon, authenticated;

-- 4) Calcula horas disponibles para un servicio en una fecha (función interna reutilizada)
create or replace function public.agenda_horas_disponibles(p_slug text, p_servicio_id uuid, p_fecha date, p_colaborador_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_neg record;
  v_horario jsonb;
  v_dias text[];
  v_codigo_dia text;
  v_servicio record;
  v_candidatos uuid[];
  v_hora time;
  v_desde time;
  v_hasta time;
  v_libres jsonb := '[]'::jsonb;
  v_ocupado boolean;
begin
  select id, config into v_neg from negocios where slug = p_slug;
  if v_neg is null then raise exception 'negocio_no_encontrado'; end if;

  select id, duracion_min into v_servicio from servicios where id = p_servicio_id and negocio_id = v_neg.id and activo;
  if v_servicio is null then raise exception 'servicio_no_encontrado'; end if;

  v_horario := v_neg.config->'horario';
  if v_horario is null then raise exception 'sin_horario'; end if;

  v_dias := (select array_agg(x) from jsonb_array_elements_text(v_horario->'dias') x);
  v_codigo_dia := (array['dom','lun','mar','mie','jue','vie','sab'])[extract(dow from p_fecha)::int + 1];
  if not (v_codigo_dia = any(v_dias)) then
    return '[]'::jsonb;
  end if;

  v_desde := (v_horario->>'desde')::time;
  v_hasta := (v_horario->>'hasta')::time;

  -- candidatos: colaborador puntual, o los que hacen ese servicio, o todos si nadie tiene asignado ninguno
  if p_colaborador_id is not null then
    v_candidatos := array[p_colaborador_id];
  else
    select array_agg(distinct cs.colaborador_id) into v_candidatos
    from colaborador_servicios cs join colaboradores c on c.id = cs.colaborador_id
    where cs.servicio_id = p_servicio_id and c.negocio_id = v_neg.id and c.activo;

    if v_candidatos is null then
      select array_agg(c.id) into v_candidatos from colaboradores c where c.negocio_id = v_neg.id and c.activo;
    end if;
  end if;

  v_hora := v_desde;
  while v_hora + make_interval(mins => v_servicio.duracion_min) <= v_hasta loop
    if v_candidatos is null or array_length(v_candidatos, 1) is null then
      -- no hay colaboradores cargados: un solo recurso compartido (colaborador_id null)
      select exists(
        select 1 from citas
        where negocio_id = v_neg.id and colaborador_id is null and fecha = p_fecha and estado <> 'cancelada'
          and hora_inicio < v_hora + make_interval(mins => v_servicio.duracion_min) and hora_fin > v_hora
      ) into v_ocupado;
      if not v_ocupado then
        v_libres := v_libres || to_jsonb(to_char(v_hora, 'HH24:MI'));
      end if;
    else
      -- libre si AL MENOS UN candidato está libre en ese horario
      select exists(
        select 1 from unnest(v_candidatos) cand(id)
        where not exists (
          select 1 from citas
          where negocio_id = v_neg.id and colaborador_id = cand.id and fecha = p_fecha and estado <> 'cancelada'
            and hora_inicio < v_hora + make_interval(mins => v_servicio.duracion_min) and hora_fin > v_hora
        )
      ) into v_ocupado;
      if v_ocupado then
        v_libres := v_libres || to_jsonb(to_char(v_hora, 'HH24:MI'));
      end if;
    end if;
    v_hora := v_hora + make_interval(mins => v_servicio.duracion_min);
  end loop;

  return v_libres;
end;
$$;
grant execute on function public.agenda_horas_disponibles(text, uuid, date, uuid) to anon, authenticated;

-- 5) Reservar cita (requiere sesión del cliente)
create or replace function public.cita_reservar(
  p_slug text, p_servicio_id uuid, p_fecha date, p_hora text,
  p_colaborador_id uuid default null,
  p_nombre text default null, p_apellido text default null, p_telefono text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_neg record;
  v_servicio record;
  v_hora_inicio time;
  v_hora_fin time;
  v_candidato uuid;
  v_disponibles jsonb;
  v_correo text;
  v_cita_id uuid;
begin
  if v_uid is null then raise exception 'no_auth'; end if;

  select id, nombre into v_neg from negocios where slug = p_slug;
  if v_neg is null then raise exception 'negocio_no_encontrado'; end if;

  select id, duracion_min, nombre into v_servicio from servicios where id = p_servicio_id and negocio_id = v_neg.id and activo;
  if v_servicio is null then raise exception 'servicio_no_encontrado'; end if;

  v_hora_inicio := p_hora::time;
  v_hora_fin := v_hora_inicio + make_interval(mins => v_servicio.duracion_min);

  -- revalida que la hora siga libre (evita doble reserva)
  v_disponibles := agenda_horas_disponibles(p_slug, p_servicio_id, p_fecha, p_colaborador_id);
  if not (v_disponibles ? to_char(v_hora_inicio, 'HH24:MI')) then
    raise exception 'cita_ocupada';
  end if;

  -- si no se pidió colaborador puntual, asigna el primero libre entre los candidatos
  if p_colaborador_id is not null then
    v_candidato := p_colaborador_id;
  else
    select c.id into v_candidato
    from colaboradores c
    left join colaborador_servicios cs on cs.colaborador_id = c.id and cs.servicio_id = p_servicio_id
    where c.negocio_id = v_neg.id and c.activo
      and not exists (
        select 1 from citas
        where negocio_id = v_neg.id and colaborador_id = c.id and fecha = p_fecha and estado <> 'cancelada'
          and hora_inicio < v_hora_fin and hora_fin > v_hora_inicio
      )
    order by (cs.colaborador_id is null)
    limit 1;
  end if;

  select email into v_correo from auth.users where id = v_uid;

  insert into clientes_kata (id, nombre, apellido, correo, telefono)
  values (v_uid, p_nombre, p_apellido, v_correo, p_telefono)
  on conflict (id) do update set
    nombre = coalesce(excluded.nombre, clientes_kata.nombre),
    apellido = coalesce(excluded.apellido, clientes_kata.apellido),
    telefono = coalesce(excluded.telefono, clientes_kata.telefono);

  insert into citas (negocio_id, servicio_id, colaborador_id, cliente_id, fecha, hora_inicio, hora_fin)
  values (v_neg.id, p_servicio_id, v_candidato, v_uid, p_fecha, v_hora_inicio, v_hora_fin)
  returning id into v_cita_id;

  return jsonb_build_object('id', v_cita_id, 'negocio', v_neg.nombre, 'servicio', v_servicio.nombre, 'fecha', p_fecha, 'hora', p_hora);
end;
$$;
grant execute on function public.cita_reservar(text, uuid, date, text, uuid, text, text, text) to authenticated;

-- 6) Lado del negocio: ver citas de un día
create or replace function public.mi_citas_dia(p_fecha date)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_negocio_id uuid;
begin
  select negocio_id into v_negocio_id from staff where user_id = auth.uid();
  if v_negocio_id is null then raise exception 'sin_negocio'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', ci.id, 'hora_inicio', to_char(ci.hora_inicio,'HH24:MI'), 'hora_fin', to_char(ci.hora_fin,'HH24:MI'),
      'servicio', s.nombre, 'colaborador', c.nombre, 'estado', ci.estado,
      'cliente', trim(coalesce(ck.nombre,'') || ' ' || coalesce(ck.apellido,'')), 'telefono', ck.telefono
    ) order by ci.hora_inicio)
    from citas ci
    join servicios s on s.id = ci.servicio_id
    left join colaboradores c on c.id = ci.colaborador_id
    join clientes_kata ck on ck.id = ci.cliente_id
    where ci.negocio_id = v_negocio_id and ci.fecha = p_fecha
  ), '[]'::jsonb);
end;
$$;
grant execute on function public.mi_citas_dia(date) to authenticated;

-- 7) Cancelar/completar una cita (dueño/colaborador)
create or replace function public.mi_cita_estado(p_id uuid, p_estado text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_negocio_id uuid;
begin
  if p_estado not in ('confirmada','cancelada','completada') then raise exception 'estado_invalido'; end if;
  select negocio_id into v_negocio_id from staff where user_id = auth.uid();
  if v_negocio_id is null then raise exception 'sin_negocio'; end if;

  update citas set estado = p_estado
  where id = p_id and negocio_id = v_negocio_id;
end;
$$;
grant execute on function public.mi_cita_estado(uuid, text) to authenticated;
