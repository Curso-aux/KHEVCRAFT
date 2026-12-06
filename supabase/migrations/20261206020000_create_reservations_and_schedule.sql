-- Client Reservation, Schedule Availability & Live Queue Schema
-- Enforces DB-level conflict prevention via partial unique index and admin-only privacy via RLS + RPCs.

-- 1. Owner Weekly Availability Schedule
create table if not exists public.availability_rules (
  id bigint generated always as identity primary key,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  slot_time text not null check (slot_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (day_of_week, slot_time)
);

create trigger availability_rules_set_updated_at
  before update on public.availability_rules
  for each row execute function public.set_updated_at();

revoke all on public.availability_rules from public, anon, authenticated;
grant select on public.availability_rules to anon, authenticated;
grant select, insert, update, delete on public.availability_rules to service_role;
grant usage, select on sequence public.availability_rules_id_seq to service_role;

alter table public.availability_rules enable row level security;

create policy "Public read access to availability rules"
  on public.availability_rules for select
  to anon, authenticated
  using (true);

insert into public.availability_rules (day_of_week, slot_time, is_active)
select d.day_num, t.slot_time, (d.day_num <> 0)
from (values (0), (1), (2), (3), (4), (5), (6)) as d(day_num)
cross join (values ('10:00'), ('13:00'), ('15:00'), ('17:00'), ('19:00')) as t(slot_time)
on conflict (day_of_week, slot_time) do nothing;

-- 2. Specific Date Blocks / Overrides
create table if not exists public.availability_overrides (
  id bigint generated always as identity primary key,
  override_date date not null unique,
  is_blocked boolean not null default true,
  reason text not null default '' check (char_length(reason) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger availability_overrides_set_updated_at
  before update on public.availability_overrides
  for each row execute function public.set_updated_at();

revoke all on public.availability_overrides from public, anon, authenticated;
grant select on public.availability_overrides to anon, authenticated;
grant select, insert, update, delete on public.availability_overrides to service_role;
grant usage, select on sequence public.availability_overrides_id_seq to service_role;

alter table public.availability_overrides enable row level security;

create policy "Public read access to availability overrides"
  on public.availability_overrides for select
  to anon, authenticated
  using (true);

-- 3. Client Reservations & Private Project Intake
create table if not exists public.client_reservations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  client_name text not null check (char_length(trim(client_name)) between 1 and 80),
  client_email text not null default '' check (char_length(client_email) <= 120),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  slot_date date not null,
  slot_time text not null check (slot_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  project_category text not null check (char_length(trim(project_category)) between 1 and 60),
  project_title text not null check (char_length(trim(project_title)) between 3 and 80),
  project_details text not null check (char_length(trim(project_details)) between 10 and 500),
  target_timeline text not null default 'Flexible' check (char_length(target_timeline) <= 60),
  budget_range text not null default 'Let''s Discuss' check (char_length(budget_range) <= 60),
  preferred_channel text not null default 'Google Meet' check (char_length(preferred_channel) <= 40),
  contact_handle text not null default '' check (char_length(contact_handle) <= 80),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  admin_note text not null default '' check (char_length(admin_note) <= 300),
  meeting_url text not null default '' check (char_length(meeting_url) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists client_reservations_active_slot_uidx
  on public.client_reservations (slot_date, slot_time)
  where status in ('pending', 'confirmed', 'in_progress');

create index if not exists client_reservations_user_id_idx
  on public.client_reservations (user_id);

create index if not exists client_reservations_status_slot_idx
  on public.client_reservations (status, slot_date, slot_time);

create trigger client_reservations_set_updated_at
  before update on public.client_reservations
  for each row execute function public.set_updated_at();

revoke all on public.client_reservations from public, anon, authenticated;
grant select, insert, update, delete on public.client_reservations to service_role;
grant usage, select on sequence public.client_reservations_id_seq to service_role;

alter table public.client_reservations enable row level security;

create or replace function public.format_public_client_name(p_full_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_parts text[];
  v_first text;
  v_last text;
begin
  v_parts := regexp_split_to_array(trim(coalesce(p_full_name, '')), '\s+');
  if array_length(v_parts, 1) is null or v_parts[1] = '' then
    return 'Client';
  end if;
  v_first := left(v_parts[1], 30);
  if array_length(v_parts, 1) >= 2 and length(v_parts[array_length(v_parts, 1)]) > 0 then
    v_last := upper(left(v_parts[array_length(v_parts, 1)], 1)) || '.';
    return v_first || ' ' || v_last;
  end if;
  return v_first;
end;
$$;

create or replace function public.get_public_schedule_and_queue(
  p_from_date date,
  p_to_date date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return jsonb_build_object(
    'rules', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'dayOfWeek', r.day_of_week,
            'slotTime', r.slot_time,
            'isActive', r.is_active
          )
          order by r.day_of_week asc, r.slot_time asc
        )
        from public.availability_rules r
      ),
      '[]'::jsonb
    ),
    'overrides', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'overrideDate', to_char(o.override_date, 'YYYY-MM-DD'),
            'isBlocked', o.is_blocked,
            'reason', o.reason
          )
          order by o.override_date asc
        )
        from public.availability_overrides o
        where o.override_date between p_from_date and p_to_date
      ),
      '[]'::jsonb
    ),
    'bookedSlots', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'slotDate', to_char(c.slot_date, 'YYYY-MM-DD'),
            'slotTime', c.slot_time,
            'status', c.status
          )
          order by c.slot_date asc, c.slot_time asc
        )
        from public.client_reservations c
        where c.status in ('pending', 'confirmed', 'in_progress')
          and c.slot_date between p_from_date and p_to_date
      ),
      '[]'::jsonb
    ),
    'queue', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', q.id,
            'queueNumber', q.queue_num,
            'displayName', public.format_public_client_name(q.client_name),
            'avatarUrl', q.avatar_url,
            'slotDate', to_char(q.slot_date, 'YYYY-MM-DD'),
            'slotTime', q.slot_time,
            'projectCategory', q.project_category,
            'status', q.status
          )
          order by q.queue_num asc
        )
        from (
          select
            c.*,
            row_number() over (
              order by
                case when c.status = 'in_progress' then 0 else 1 end asc,
                c.slot_date asc,
                c.slot_time asc,
                c.created_at asc
            ) as queue_num
          from public.client_reservations c
          where c.status in ('pending', 'confirmed', 'in_progress')
            and c.slot_date >= p_from_date
          limit 50
        ) q
      ),
      '[]'::jsonb
    )
  );
end;
$$;
revoke all on function public.get_public_schedule_and_queue(date, date) from public;
grant execute on function public.get_public_schedule_and_queue(date, date) to anon, authenticated, service_role;

create or replace function public.admin_create_reservation(
  p_token text,
  p_user_id uuid,
  p_client_name text,
  p_client_email text,
  p_avatar_url text,
  p_slot_date date,
  p_slot_time text,
  p_project_category text,
  p_project_title text,
  p_project_details text,
  p_target_timeline text,
  p_budget_range text,
  p_preferred_channel text,
  p_contact_handle text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dow smallint;
  v_active_count integer;
  v_row public.client_reservations;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Client login is required';
  end if;

  if exists (
    select 1 from public.availability_overrides o
    where o.override_date = p_slot_date and o.is_blocked = true
  ) then
    raise exception 'DATE_BLOCKED' using errcode = 'P0001';
  end if;

  v_dow := extract(dow from p_slot_date)::smallint;
  if not exists (
    select 1 from public.availability_rules r
    where r.day_of_week = v_dow
      and r.slot_time = p_slot_time
      and r.is_active = true
  ) then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end if;

  select count(*) into v_active_count
  from public.client_reservations c
  where c.user_id = p_user_id
    and c.status in ('pending', 'confirmed', 'in_progress');

  if v_active_count >= 2 then
    raise exception 'MAX_ACTIVE_BOOKINGS' using errcode = 'P0001';
  end if;

  insert into public.client_reservations (
    user_id,
    client_name,
    client_email,
    avatar_url,
    slot_date,
    slot_time,
    project_category,
    project_title,
    project_details,
    target_timeline,
    budget_range,
    preferred_channel,
    contact_handle,
    status
  ) values (
    p_user_id,
    left(trim(coalesce(p_client_name, 'Client')), 80),
    left(trim(coalesce(p_client_email, '')), 120),
    left(trim(coalesce(p_avatar_url, '')), 500),
    p_slot_date,
    p_slot_time,
    left(trim(coalesce(p_project_category, 'Web Application')), 60),
    left(trim(p_project_title), 80),
    left(trim(p_project_details), 500),
    left(trim(coalesce(p_target_timeline, 'Flexible')), 60),
    left(trim(coalesce(p_budget_range, 'Let''s Discuss')), 60),
    left(trim(coalesce(p_preferred_channel, 'Google Meet')), 40),
    left(trim(coalesce(p_contact_handle, '')), 80),
    'pending'
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'clientName', v_row.client_name,
    'clientEmail', v_row.client_email,
    'avatarUrl', v_row.avatar_url,
    'slotDate', to_char(v_row.slot_date, 'YYYY-MM-DD'),
    'slotTime', v_row.slot_time,
    'projectCategory', v_row.project_category,
    'projectTitle', v_row.project_title,
    'projectDetails', v_row.project_details,
    'targetTimeline', v_row.target_timeline,
    'budgetRange', v_row.budget_range,
    'preferredChannel', v_row.preferred_channel,
    'contactHandle', v_row.contact_handle,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;
revoke all on function public.admin_create_reservation(text, uuid, text, text, text, date, text, text, text, text, text, text, text, text) from public;
grant execute on function public.admin_create_reservation(text, uuid, text, text, text, date, text, text, text, text, text, text, text, text) to anon, authenticated, service_role;

create or replace function public.admin_list_user_reservations(
  p_token text,
  p_user_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'clientName', c.client_name,
          'clientEmail', c.client_email,
          'avatarUrl', c.avatar_url,
          'slotDate', to_char(c.slot_date, 'YYYY-MM-DD'),
          'slotTime', c.slot_time,
          'projectCategory', c.project_category,
          'projectTitle', c.project_title,
          'projectDetails', c.project_details,
          'targetTimeline', c.target_timeline,
          'budgetRange', c.budget_range,
          'preferredChannel', c.preferred_channel,
          'contactHandle', c.contact_handle,
          'status', c.status,
          'adminNote', c.admin_note,
          'meetingUrl', c.meeting_url,
          'createdAt', c.created_at
        )
        order by c.slot_date asc, c.slot_time asc, c.created_at desc
      )
      from public.client_reservations c
      where c.user_id = p_user_id
    ),
    '[]'::jsonb
  );
end;
$$;
revoke all on function public.admin_list_user_reservations(text, uuid) from public;
grant execute on function public.admin_list_user_reservations(text, uuid) to anon, authenticated, service_role;

create or replace function public.admin_cancel_user_reservation(
  p_token text,
  p_id bigint,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  update public.client_reservations
  set status = 'cancelled'
  where id = p_id
    and user_id = p_user_id
    and status in ('pending', 'confirmed');

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;
revoke all on function public.admin_cancel_user_reservation(text, bigint, uuid) from public;
grant execute on function public.admin_cancel_user_reservation(text, bigint, uuid) to anon, authenticated, service_role;

create or replace function public.admin_list_reservations(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'reservations', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'clientName', c.client_name,
            'clientEmail', c.client_email,
            'avatarUrl', c.avatar_url,
            'slotDate', to_char(c.slot_date, 'YYYY-MM-DD'),
            'slotTime', c.slot_time,
            'projectCategory', c.project_category,
            'projectTitle', c.project_title,
            'projectDetails', c.project_details,
            'targetTimeline', c.target_timeline,
            'budgetRange', c.budget_range,
            'preferredChannel', c.preferred_channel,
            'contactHandle', c.contact_handle,
            'status', c.status,
            'adminNote', c.admin_note,
            'meetingUrl', c.meeting_url,
            'createdAt', c.created_at
          )
          order by
            case
              when c.status = 'in_progress' then 0
              when c.status = 'confirmed' then 1
              when c.status = 'pending' then 2
              when c.status = 'completed' then 3
              else 4
            end asc,
            c.slot_date asc,
            c.slot_time asc,
            c.created_at desc
        )
        from public.client_reservations c
      ),
      '[]'::jsonb
    ),
    'rules', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'dayOfWeek', r.day_of_week,
            'slotTime', r.slot_time,
            'isActive', r.is_active
          )
          order by r.day_of_week asc, r.slot_time asc
        )
        from public.availability_rules r
      ),
      '[]'::jsonb
    ),
    'overrides', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'overrideDate', to_char(o.override_date, 'YYYY-MM-DD'),
            'isBlocked', o.is_blocked,
            'reason', o.reason
          )
          order by o.override_date asc
        )
        from public.availability_overrides o
      ),
      '[]'::jsonb
    )
  );
end;
$$;
revoke all on function public.admin_list_reservations(text) from public;
grant execute on function public.admin_list_reservations(text) to anon, authenticated, service_role;

create or replace function public.admin_update_reservation(
  p_token text,
  p_id bigint,
  p_status text,
  p_admin_note text,
  p_meeting_url text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.client_reservations;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  update public.client_reservations
  set
    status = coalesce(nullif(p_status, ''), status),
    admin_note = left(trim(coalesce(p_admin_note, admin_note)), 300),
    meeting_url = left(trim(coalesce(p_meeting_url, meeting_url)), 300)
  where id = p_id
  returning * into v_row;

  if v_row.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'clientName', v_row.client_name,
    'clientEmail', v_row.client_email,
    'avatarUrl', v_row.avatar_url,
    'slotDate', to_char(v_row.slot_date, 'YYYY-MM-DD'),
    'slotTime', v_row.slot_time,
    'projectCategory', v_row.project_category,
    'projectTitle', v_row.project_title,
    'projectDetails', v_row.project_details,
    'targetTimeline', v_row.target_timeline,
    'budgetRange', v_row.budget_range,
    'preferredChannel', v_row.preferred_channel,
    'contactHandle', v_row.contact_handle,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;
revoke all on function public.admin_update_reservation(text, bigint, text, text, text) from public;
grant execute on function public.admin_update_reservation(text, bigint, text, text, text) to anon, authenticated, service_role;

create or replace function public.admin_delete_reservation(
  p_token text,
  p_id bigint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  delete from public.client_reservations where id = p_id;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;
revoke all on function public.admin_delete_reservation(text, bigint) from public;
grant execute on function public.admin_delete_reservation(text, bigint) to anon, authenticated, service_role;

create or replace function public.admin_save_availability(
  p_token text,
  p_rules jsonb,
  p_overrides jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  delete from public.availability_rules where id > 0;
  for v_item in select * from jsonb_array_elements(coalesce(p_rules, '[]'::jsonb))
  loop
    insert into public.availability_rules (day_of_week, slot_time, is_active)
    values (
      (v_item->>'dayOfWeek')::smallint,
      v_item->>'slotTime',
      coalesce((v_item->>'isActive')::boolean, true)
    )
    on conflict (day_of_week, slot_time) do update set
      is_active = excluded.is_active;
  end loop;

  delete from public.availability_overrides where id > 0;
  for v_item in select * from jsonb_array_elements(coalesce(p_overrides, '[]'::jsonb))
  loop
    insert into public.availability_overrides (override_date, is_blocked, reason)
    values (
      (v_item->>'overrideDate')::date,
      coalesce((v_item->>'isBlocked')::boolean, true),
      left(trim(coalesce(v_item->>'reason', '')), 100)
    )
    on conflict (override_date) do update set
      is_blocked = excluded.is_blocked,
      reason = excluded.reason;
  end loop;
end;
$$;
revoke all on function public.admin_save_availability(text, jsonb, jsonb) from public;
grant execute on function public.admin_save_availability(text, jsonb, jsonb) to anon, authenticated, service_role;
