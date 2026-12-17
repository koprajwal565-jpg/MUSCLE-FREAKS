create or replace function public.update_worker_details(
  p_worker_id uuid,
  p_full_name text,
  p_responsibilities text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_owner() then raise exception 'Owner access is required'; end if;
  if p_full_name is null or length(trim(p_full_name)) not between 1 and 100 then raise exception 'Worker name must contain 1 to 100 characters'; end if;
  if p_responsibilities is null or length(trim(p_responsibilities)) not between 1 and 300 then raise exception 'Responsibilities must contain 1 to 300 characters'; end if;

  update public.profiles
  set full_name = trim(p_full_name)
  where id = p_worker_id and role = 'worker';
  if not found then raise exception 'Worker account was not found'; end if;

  update public.workers
  set responsibilities = trim(p_responsibilities)
  where user_id = p_worker_id;
  if not found then raise exception 'Worker access record was not found'; end if;
end;
$$;

create or replace function public.request_membership_booking(
  p_plan_id uuid,
  p_start_date date,
  p_method text,
  p_details jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking_id uuid;
  v_price numeric(10, 2);
begin
  if v_user_id is null then raise exception 'Sign in to request a membership'; end if;

  perform 1 from public.profiles
  where id = v_user_id and role = 'student' and is_active
  for update;
  if not found then raise exception 'An active student account is required'; end if;

  if p_start_date < current_date then raise exception 'Membership start date cannot be in the past'; end if;
  if p_method not in ('cash', 'upi_demo') then raise exception 'Unsupported demo payment method'; end if;

  select price into v_price from public.membership_plans where id = p_plan_id and is_active;
  if v_price is null then raise exception 'The selected membership plan is unavailable'; end if;

  if exists (
    select 1 from public.memberships
    where user_id = v_user_id and status = 'active'
      and start_date <= current_date and expiry_date >= current_date
  ) then raise exception 'You already have an active membership'; end if;

  if exists (select 1 from public.bookings where user_id = v_user_id and status = 'pending') then
    raise exception 'You already have a pending membership request';
  end if;

  insert into public.bookings (user_id, plan_id, start_date, details)
  values (v_user_id, p_plan_id, p_start_date, coalesce(p_details, '{}'::jsonb))
  returning id into v_booking_id;

  insert into public.payments (user_id, booking_id, amount, method, status)
  values (v_user_id, v_booking_id, v_price, p_method, 'pending');

  return v_booking_id;
end;
$$;

grant execute on function public.update_worker_details(uuid, text, text) to authenticated;
grant execute on function public.request_membership_booking(uuid, date, text, jsonb) to authenticated;

create or replace function public.cancel_membership_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_active_student() then
    raise exception 'An active student account is required';
  end if;

  update public.bookings
  set status = 'cancelled', updated_at = now()
  where id = p_booking_id and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Pending booking was not found'; end if;

  update public.payments
  set status = 'failed'
  where booking_id = p_booking_id and status = 'pending';
end;
$$;

grant execute on function public.cancel_membership_booking(uuid) to authenticated;
