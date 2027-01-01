-- Ejecutar en Supabase SQL Editor para aplicar el margen de 12 horas
-- en la funcion que guarda las reservas.

create or replace function public.create_booking_batch(
  p_booking_code text,
  p_service_category text,
  p_plan_id text,
  p_plan_name text,
  p_billing_unit text,
  p_sessions jsonb,
  p_duration_hours integer,
  p_addons jsonb,
  p_subtotal_rd integer,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_notes text default ''
)
returns setof public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session jsonb;
  v_date date;
  v_start integer;
  v_end integer;
  v_idx integer := 0;
  v_total integer := jsonb_array_length(p_sessions);
  v_dow integer;
  v_week_start date;
  v_seen_weeks date[] := array[]::date[];
begin
  if v_total is null or v_total < 1 or v_total > 4 then
    raise exception 'Cantidad de sesiones invalida.';
  end if;

  if p_billing_unit = 'month' and v_total <> 4 then
    raise exception 'Los planes mensuales requieren exactamente 4 sesiones (1 por semana calendario).';
  end if;

  for v_session in select * from jsonb_array_elements(p_sessions) loop
    v_idx := v_idx + 1;
    v_date := (v_session->>'booking_date')::date;
    v_start := (v_session->>'start_minute')::integer;
    v_end := (v_session->>'end_minute')::integer;
    v_dow := extract(dow from v_date)::integer;

    if v_dow = 0 then
      raise exception 'El estudio permanece cerrado los domingos.';
    end if;

    if p_billing_unit = 'month' then
      v_week_start := date_trunc('week', v_date::timestamp)::date;
      if v_week_start = any(v_seen_weeks) then
        raise exception 'En planes mensuales solo se permite 1 sesion por semana calendario.';
      end if;
      v_seen_weeks := array_append(v_seen_weeks, v_week_start);
    end if;

    if (
      ((v_date + make_interval(mins => v_start)) at time zone 'America/Santo_Domingo')
      < (now() + interval '12 hours')
    ) then
      raise exception 'Las sesiones se reservan con al menos 12 horas de anticipación.';
    end if;

    if v_dow = 6 then
      if v_start < 540 or v_end > 1020 then
        raise exception 'Horario fuera de atencion de sabados (9:00 AM - 5:00 PM).';
      end if;
    else
      if v_start < 510 or v_end > 1200 then
        raise exception 'Horario fuera de atencion de lunes a viernes (8:30 AM - 8:00 PM).';
      end if;
    end if;

    if exists (
      select 1
      from public.blocked_dates d
      where d.block_date = v_date
        and (
          d.full_day = true
          or int4range(d.start_minute, d.end_minute, '[)') && int4range(v_start, v_end, '[)')
        )
    ) then
      raise exception 'Esta fecha u horario no está disponible (bloqueado por el estudio).';
    end if;

    return query
    insert into public.bookings (
      booking_code,
      service_category,
      plan_id,
      plan_name,
      billing_unit,
      booking_date,
      start_minute,
      end_minute,
      duration_hours,
      session_index,
      total_sessions,
      addons,
      subtotal_rd,
      customer_name,
      customer_phone,
      customer_email,
      notes,
      status
    )
    values (
      p_booking_code,
      p_service_category,
      p_plan_id,
      p_plan_name,
      p_billing_unit,
      v_date,
      v_start,
      v_end,
      p_duration_hours,
      v_idx,
      v_total,
      coalesce(p_addons, '[]'::jsonb),
      p_subtotal_rd,
      p_customer_name,
      p_customer_phone,
      p_customer_email,
      coalesce(p_notes, ''),
      'pending_deposit'
    )
    returning *;
  end loop;
end;
$$;

grant execute on function public.create_booking_batch(
  text, text, text, text, text, jsonb, integer, jsonb, integer, text, text, text, text
) to anon, authenticated;
