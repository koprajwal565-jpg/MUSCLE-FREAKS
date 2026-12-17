create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('owner', 'worker', 'student')),
  full_name text not null default '',
  email text not null,
  phone text,
  student_code text unique default ('MF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  price numeric(10, 2) not null check (price > 0),
  duration_months integer not null check (duration_months > 0),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id),
  start_date date not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
  details jsonb not null default '{}'::jsonb,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_user_created_idx on public.bookings(user_id, created_at desc);
create index bookings_status_created_idx on public.bookings(status, created_at desc);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id),
  booking_id uuid not null unique references public.bookings(id),
  status text not null default 'active' check (status in ('active', 'expired', 'pending')),
  start_date date not null,
  expiry_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expiry_date > start_date)
);
create index memberships_user_status_idx on public.memberships(user_id, status, expiry_date);
create index memberships_expiry_idx on public.memberships(expiry_date);

create table public.workers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  responsibilities text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.worker_assignments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(user_id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(worker_id, student_id)
);
create index worker_assignments_student_idx on public.worker_assignments(student_id);

create table public.worker_tasks (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(user_id) on delete cascade,
  assigned_by uuid not null references public.profiles(id),
  title text not null,
  description text not null default '',
  status text not null default 'assigned' check (status in ('assigned', 'in_progress', 'completed')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index worker_tasks_worker_status_idx on public.worker_tasks(worker_id, status, due_date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id),
  amount numeric(10, 2) not null check (amount > 0),
  method text not null check (method in ('upi_demo', 'upi_manual', 'cash', 'razorpay')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  transaction_reference text,
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index payments_user_created_idx on public.payments(user_id, created_at desc);
create index payments_status_created_idx on public.payments(status, created_at desc);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  checked_in_by uuid references public.profiles(id),
  checked_in_at timestamptz not null default now(),
  method text not null default 'staff' check (method in ('staff', 'qr')),
  notes text,
  created_at timestamptz not null default now()
);
create index attendance_student_checkin_idx on public.attendance(student_id, checked_in_at desc);
create index attendance_checkin_idx on public.attendance(checked_in_at desc);

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  title text not null,
  exercises jsonb not null default '[]'::jsonb,
  trainer_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workout_plans_student_created_idx on public.workout_plans(student_id, created_at desc);

create table public.trainer_bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  requested_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trainer_bookings_requested_idx on public.trainer_bookings(requested_at, status);
create index trainer_bookings_student_idx on public.trainer_bookings(student_id, requested_at desc);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id),
  title text not null,
  body text not null,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_published_idx on public.announcements(is_published, published_at desc);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating integer check (rating between 1 and 5),
  message text not null,
  created_at timestamptz not null default now()
);
create index feedback_user_created_idx on public.feedback(user_id, created_at desc);

create table public.gym_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null unique default true check (singleton),
  address text not null default 'BB Road, Opposite to Union Bank of India, Vijayapura Cross Signal, Devanahalli Town, Bangalore Rural District, Karnataka – 562110.',
  phone text,
  whatsapp text,
  upi_id text,
  payment_qr_url text,
  opening_hours text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications(user_id, created_at desc);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 100),
  email text not null check (length(email) <= 254),
  message text not null check (length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'membership_plans', 'bookings', 'memberships', 'workers',
    'worker_tasks', 'workout_plans', 'trainer_bookings', 'announcements', 'gym_settings'
  ] loop
    execute format(
      'create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',
      table_name
    );
  end loop;
end;
$$;

insert into public.membership_plans (name, price, duration_months, description) values
  ('MONTHLY', 2500, 1, 'A focused month to build your rhythm.'),
  ('SIX MONTHS', 9000, 6, 'Consistency that compounds over time.'),
  ('YEARLY', 14000, 12, 'Make strength part of your everyday.')
on conflict (name) do nothing;

insert into public.gym_settings (singleton) values (true)
on conflict (singleton) do nothing;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner' and is_active
  );
$$;

create or replace function public.set_worker_task_status(p_task_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_worker() then raise exception 'Active worker access is required'; end if;
  if p_status not in ('in_progress', 'completed') then raise exception 'Unsupported task status'; end if;
  update public.worker_tasks
  set status = p_status, updated_at = now()
  where id = p_task_id and worker_id = auth.uid();
  if not found then raise exception 'Assigned task was not found'; end if;
end;
$$;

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

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active
  );
$$;

create or replace function public.is_active_student()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'student' and is_active
  );
$$;

create or replace function public.is_worker()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    join public.workers w on w.user_id = p.id
    where p.id = auth.uid() and p.role = 'worker' and p.is_active and w.is_active
  );
$$;

create or replace function public.is_assigned_to_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.worker_assignments wa
    join public.workers w on w.user_id = wa.worker_id and w.is_active
    join public.profiles worker_profile
      on worker_profile.id = wa.worker_id and worker_profile.role = 'worker' and worker_profile.is_active
    join public.profiles p on p.id = wa.student_id and p.is_active
    where wa.worker_id = auth.uid() and wa.student_id = p_student_id
  );
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, email, phone)
  values (
    new.id,
    'student',
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'phone', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_owner() and (
    new.role is distinct from old.role
    or new.email is distinct from old.email
    or new.student_code is distinct from old.student_code
    or new.is_active is distinct from old.is_active
  ) then
    raise exception 'Only an authorized owner can change protected account fields';
  end if;
  return new;
end;
$$;

create trigger protect_profile_role
  before update of role, email, student_code, is_active on public.profiles
  for each row execute function public.prevent_self_role_change();

create or replace function public.set_announcement_published_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.is_published and new.published_at is null then
    new.published_at := now();
  elsif not new.is_published then
    new.published_at := null;
  end if;
  return new;
end;
$$;

create trigger announcement_published_at
  before insert or update of is_published on public.announcements
  for each row execute function public.set_announcement_published_at();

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
  if not found then
    raise exception 'An active student account is required';
  end if;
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

create or replace function public.review_membership_booking(p_booking_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking public.bookings%rowtype;
  v_duration integer;
begin
  if not public.is_owner() then raise exception 'Owner access is required'; end if;
  if p_decision not in ('confirmed', 'rejected') then raise exception 'Decision must be confirmed or rejected'; end if;

  update public.bookings
  set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  where id = p_booking_id and status = 'pending'
  returning * into v_booking;

  if not found then raise exception 'Pending booking was not found'; end if;

  if p_decision = 'confirmed' then
    if not exists (
      select 1 from public.payments
      where booking_id = v_booking.id and status = 'paid'
    ) then raise exception 'Verify the booking payment before confirming the membership'; end if;
    if exists (
      select 1 from public.memberships
      where user_id = v_booking.user_id and status = 'active'
        and start_date <= current_date and expiry_date >= current_date
    ) then raise exception 'The student already has an active membership'; end if;

    select duration_months into v_duration from public.membership_plans where id = v_booking.plan_id;
    insert into public.memberships (user_id, plan_id, booking_id, status, start_date, expiry_date)
    values (
      v_booking.user_id, v_booking.plan_id, v_booking.id, 'active',
      v_booking.start_date, (v_booking.start_date + make_interval(months => v_duration))::date
    );
  else
    update public.payments
    set status = 'failed'
    where booking_id = v_booking.id and status = 'pending';
  end if;
end;
$$;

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

create or replace function public.mark_student_attendance(p_student_id uuid, p_method text default 'staff')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attendance_id uuid;
begin
  if p_method not in ('staff', 'qr') then raise exception 'Unsupported attendance method'; end if;
  if not (public.is_owner() or (public.is_worker() and public.is_assigned_to_student(p_student_id))) then
    raise exception 'You are not authorized to check in this student';
  end if;
  if not exists (
    select 1 from public.profiles where id = p_student_id and role = 'student' and is_active
  ) then raise exception 'The selected student account is unavailable'; end if;
  if not exists (
    select 1 from public.memberships
    where user_id = p_student_id and status = 'active'
      and start_date <= current_date and expiry_date >= current_date
  ) then raise exception 'Student does not have a current active membership'; end if;

  insert into public.attendance (student_id, checked_in_by, method)
  values (p_student_id, auth.uid(), p_method)
  returning id into v_attendance_id;
  return v_attendance_id;
end;
$$;

create or replace function public.verify_payment(p_payment_id uuid, p_reference text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_owner() then raise exception 'Owner access is required'; end if;
  update public.payments
  set status = 'paid', transaction_reference = coalesce(nullif(trim(p_reference), ''), transaction_reference),
      verified_by = auth.uid(), verified_at = now()
  where id = p_payment_id and status = 'pending';
  if not found then raise exception 'Pending payment was not found'; end if;
end;
$$;

create or replace function public.record_payment_refund(p_payment_id uuid, p_reference text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_owner() then raise exception 'Owner access is required'; end if;
  update public.payments
  set status = 'refunded', transaction_reference = coalesce(nullif(trim(p_reference), ''), transaction_reference),
      verified_by = auth.uid(), verified_at = now()
  where id = p_payment_id and status = 'paid';
  if not found then raise exception 'Paid payment was not found'; end if;
end;
$$;

alter table public.profiles enable row level security;
alter table public.membership_plans enable row level security;
alter table public.bookings enable row level security;
alter table public.memberships enable row level security;
alter table public.workers enable row level security;
alter table public.worker_assignments enable row level security;
alter table public.worker_tasks enable row level security;
alter table public.payments enable row level security;
alter table public.attendance enable row level security;
alter table public.workout_plans enable row level security;
alter table public.trainer_bookings enable row level security;
alter table public.announcements enable row level security;
alter table public.feedback enable row level security;
alter table public.gym_settings enable row level security;
alter table public.notifications enable row level security;
alter table public.contact_messages enable row level security;

create policy "Profiles visible to account, owner, or assigned worker"
on public.profiles for select to authenticated
using ((id = auth.uid() and is_active) or public.is_owner() or public.is_assigned_to_student(id));
create policy "Users update their own basic profile"
on public.profiles for update to authenticated
using ((id = auth.uid() and is_active) or public.is_owner())
with check ((id = auth.uid() and is_active) or public.is_owner());

create policy "Membership plans are public to read"
on public.membership_plans for select to anon, authenticated using (true);
create policy "Owners manage membership plans"
on public.membership_plans for all to authenticated
using (public.is_owner()) with check (public.is_owner());

create policy "Owners manage bookings"
on public.bookings for all to authenticated
using (public.is_owner()) with check (public.is_owner());
create policy "Students read their bookings"
on public.bookings for select to authenticated using (user_id = auth.uid() and public.is_active_student());

create policy "Owners manage memberships"
on public.memberships for all to authenticated
using (public.is_owner()) with check (public.is_owner());
create policy "Students read their memberships"
on public.memberships for select to authenticated using (user_id = auth.uid() and public.is_active_student());

create policy "Owners manage workers"
on public.workers for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Workers read their own worker record"
on public.workers for select to authenticated using (user_id = auth.uid());

create policy "Owners manage worker assignments"
on public.worker_assignments for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Workers read their assignments"
on public.worker_assignments for select to authenticated using (public.is_worker() and worker_id = auth.uid());

create policy "Owners manage worker tasks"
on public.worker_tasks for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Workers read their assigned tasks"
on public.worker_tasks for select to authenticated using (public.is_worker() and worker_id = auth.uid());

create policy "Owners manage payments"
on public.payments for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Students read their payments"
on public.payments for select to authenticated using (user_id = auth.uid() and public.is_active_student());

create policy "Owners read all attendance"
on public.attendance for select to authenticated using (public.is_owner());
create policy "Students read their attendance"
on public.attendance for select to authenticated using (student_id = auth.uid() and public.is_active_student());
create policy "Workers read assigned attendance"
on public.attendance for select to authenticated using (public.is_assigned_to_student(student_id));

create policy "Owners manage workout plans"
on public.workout_plans for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Students read their workout plans"
on public.workout_plans for select to authenticated using (student_id = auth.uid() and public.is_active_student());
create policy "Workers manage assigned workout plans"
on public.workout_plans for all to authenticated
using (public.is_worker() and public.is_assigned_to_student(student_id))
with check (public.is_worker() and public.is_assigned_to_student(student_id));

create policy "Owners manage trainer bookings"
on public.trainer_bookings for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Students read their trainer bookings"
on public.trainer_bookings for select to authenticated using (student_id = auth.uid() and public.is_active_student());
create policy "Students request trainer bookings"
on public.trainer_bookings for insert to authenticated with check (student_id = auth.uid() and public.is_active_student() and requested_at >= now());
create policy "Workers read trainer bookings"
on public.trainer_bookings for select to authenticated using (public.is_worker() and public.is_assigned_to_student(student_id));

create policy "Published announcements are visible"
on public.announcements for select to anon, authenticated using (is_published or public.is_owner());
create policy "Owners manage announcements"
on public.announcements for all to authenticated using (public.is_owner()) with check (public.is_owner());

create policy "Students submit their own feedback"
on public.feedback for insert to authenticated with check (user_id = auth.uid() and public.is_active_student());
create policy "Students read their own feedback"
on public.feedback for select to authenticated using (user_id = auth.uid() and public.is_active_student());
create policy "Owners manage feedback"
on public.feedback for all to authenticated using (public.is_owner()) with check (public.is_owner());

create policy "Gym settings are public to read"
on public.gym_settings for select to anon, authenticated using (true);
create policy "Owners manage gym settings"
on public.gym_settings for all to authenticated using (public.is_owner()) with check (public.is_owner());

create policy "Users manage their own notifications"
on public.notifications for all to authenticated using (user_id = auth.uid() and public.is_active_user()) with check (user_id = auth.uid() and public.is_active_user());
create policy "Owners create notifications"
on public.notifications for insert to authenticated with check (public.is_owner());

create policy "Public can send contact messages"
on public.contact_messages for insert to anon, authenticated with check (true);
create policy "Owners read contact messages"
on public.contact_messages for select to authenticated using (public.is_owner());

grant execute on function public.request_membership_booking(uuid, date, text, jsonb) to authenticated;
grant execute on function public.review_membership_booking(uuid, text) to authenticated;
grant execute on function public.cancel_membership_booking(uuid) to authenticated;
grant execute on function public.mark_student_attendance(uuid, text) to authenticated;
grant execute on function public.verify_payment(uuid, text) to authenticated;
grant execute on function public.record_payment_refund(uuid, text) to authenticated;
grant execute on function public.set_worker_task_status(uuid, text) to authenticated;
grant execute on function public.update_worker_details(uuid, text, text) to authenticated;
