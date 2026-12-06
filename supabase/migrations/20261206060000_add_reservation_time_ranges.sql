-- Time Range / Window ("Between" Start Time to End Time) + Atomic Overlap Protection

alter table public.client_reservations
  add column if not exists slot_end_time text not null default '';

-- Backfill existing inquiries with a 1-hour window (capped at 23:59)
update public.client_reservations
set slot_end_time = case
  when (split_part(slot_time, ':', 1)::int * 60 + split_part(slot_time, ':', 2)::int + 60) >= 1439
  then '23:59'
  else lpad(((split_part(slot_time, ':', 1)::int * 60 + split_part(slot_time, ':', 2)::int + 60) / 60)::text, 2, '0')
       || ':' ||
       lpad(((split_part(slot_time, ':', 1)::int * 60 + split_part(slot_time, ':', 2)::int + 60) % 60)::text, 2, '0')
end
where slot_end_time = '';

alter table public.client_reservations
  drop constraint if exists client_reservations_slot_end_time_format_check,
  drop constraint if exists client_reservations_slot_time_range_check;

alter table public.client_reservations
  add constraint client_reservations_slot_end_time_format_check
    check (slot_end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add constraint client_reservations_slot_time_range_check
    check (slot_end_time > slot_time);

-- Update public schedule & queue RPC to expose slotEndTime for range display & overlap checks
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
            'slotEndTime', c.slot_end_time,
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
            'slotEndTime', q.slot_end_time,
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

-- Replace admin_create_reservation with atomic time-range overlap protection
drop function if exists public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text, text
);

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
  p_contact_handle text,
  p_attachment_name text default '',
  p_attachment_size integer default 0,
  p_attachment_base64 text default '',
  p_attachment_mime text default 'application/pdf',
  p_slot_end_time text default ''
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
  v_has_att boolean;
  v_att_bytes bytea;
  v_clean_name text;
  v_clean_mime text;
  v_start_min integer;
  v_end_min integer;
  v_end_time text;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Client login is required';
  end if;

  if p_slot_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'INVALID_TIME_RANGE' using errcode = 'P0001';
  end if;

  v_start_min := split_part(p_slot_time, ':', 1)::int * 60 + split_part(p_slot_time, ':', 2)::int;

  if coalesce(trim(p_slot_end_time), '') = '' then
    v_end_min := least(v_start_min + 60, 1439);
    v_end_time := lpad((v_end_min / 60)::text, 2, '0') || ':' || lpad((v_end_min % 60)::text, 2, '0');
  else
    v_end_time := trim(p_slot_end_time);
    if v_end_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'INVALID_TIME_RANGE' using errcode = 'P0001';
    end if;
    v_end_min := split_part(v_end_time, ':', 1)::int * 60 + split_part(v_end_time, ':', 2)::int;
  end if;

  if (v_end_min - v_start_min) < 15 or (v_end_min - v_start_min) > 240 then
    raise exception 'INVALID_TIME_RANGE' using errcode = 'P0001';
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
      and r.is_active = true
  ) then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end if;

  -- Serialize concurrent bookings for the same date so overlapping ranges can never race
  perform pg_advisory_xact_lock(hashtext('khevcraft-res-date-' || p_slot_date::text));

  if exists (
    select 1
    from public.client_reservations c
    where c.slot_date = p_slot_date
      and c.status in ('pending', 'confirmed', 'in_progress')
      and c.slot_time < v_end_time
      and p_slot_time < c.slot_end_time
  ) then
    raise exception 'SLOT_OVERLAP' using errcode = '23505';
  end if;

  select count(*) into v_active_count
  from public.client_reservations c
  where c.user_id = p_user_id
    and c.status in ('pending', 'confirmed', 'in_progress');

  if v_active_count >= 2 then
    raise exception 'MAX_ACTIVE_BOOKINGS' using errcode = 'P0001';
  end if;

  v_has_att := coalesce(p_attachment_base64, '') <> '' and coalesce(p_attachment_size, 0) > 0;
  v_clean_name := left(trim(coalesce(p_attachment_name, '')), 120);
  v_clean_mime := trim(coalesce(p_attachment_mime, 'application/pdf'));

  if v_has_att then
    if v_clean_mime not in (
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) then
      raise exception 'INVALID_ATTACHMENT_TYPE' using errcode = 'P0001';
    end if;

    v_att_bytes := decode(p_attachment_base64, 'base64');
    if octet_length(v_att_bytes) < 5 or octet_length(v_att_bytes) > 5242880 then
      raise exception 'INVALID_ATTACHMENT_SIZE' using errcode = 'P0001';
    end if;
    if v_clean_name = '' then
      v_clean_name := 'project-brief.pdf';
    end if;
  end if;

  insert into public.client_reservations (
    user_id,
    client_name,
    client_email,
    avatar_url,
    slot_date,
    slot_time,
    slot_end_time,
    project_category,
    project_title,
    project_details,
    target_timeline,
    budget_range,
    preferred_channel,
    contact_handle,
    attachment_name,
    attachment_size,
    status
  ) values (
    p_user_id,
    left(trim(coalesce(p_client_name, 'Client')), 80),
    left(trim(coalesce(p_client_email, '')), 120),
    left(trim(coalesce(p_avatar_url, '')), 500),
    p_slot_date,
    p_slot_time,
    v_end_time,
    left(trim(coalesce(p_project_category, 'Web Application')), 60),
    left(trim(p_project_title), 80),
    left(trim(p_project_details), 500),
    left(trim(coalesce(p_target_timeline, 'Flexible')), 60),
    left(trim(coalesce(p_budget_range, 'Let''s Discuss')), 60),
    left(trim(coalesce(p_preferred_channel, 'Google Meet')), 40),
    left(trim(coalesce(p_contact_handle, '')), 80),
    case when v_has_att then v_clean_name else '' end,
    case when v_has_att then octet_length(v_att_bytes) else 0 end,
    'pending'
  )
  returning * into v_row;

  if v_has_att then
    insert into public.reservation_attachments (
      reservation_id,
      file_name,
      mime_type,
      size_bytes,
      content_bytes
    ) values (
      v_row.id,
      v_clean_name,
      v_clean_mime,
      octet_length(v_att_bytes),
      v_att_bytes
    );
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'clientName', v_row.client_name,
    'clientEmail', v_row.client_email,
    'avatarUrl', v_row.avatar_url,
    'slotDate', to_char(v_row.slot_date, 'YYYY-MM-DD'),
    'slotTime', v_row.slot_time,
    'slotEndTime', v_row.slot_end_time,
    'projectCategory', v_row.project_category,
    'projectTitle', v_row.project_title,
    'projectDetails', v_row.project_details,
    'targetTimeline', v_row.target_timeline,
    'budgetRange', v_row.budget_range,
    'preferredChannel', v_row.preferred_channel,
    'contactHandle', v_row.contact_handle,
    'attachmentName', v_row.attachment_name,
    'attachmentSize', v_row.attachment_size,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;

revoke all on function public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text, text, text
) from public;
grant execute on function public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text, text, text
) to anon, authenticated, service_role;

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
          'slotEndTime', c.slot_end_time,
          'projectCategory', c.project_category,
          'projectTitle', c.project_title,
          'projectDetails', c.project_details,
          'targetTimeline', c.target_timeline,
          'budgetRange', c.budget_range,
          'preferredChannel', c.preferred_channel,
          'contactHandle', c.contact_handle,
          'attachmentName', c.attachment_name,
          'attachmentSize', c.attachment_size,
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
            'slotEndTime', c.slot_end_time,
            'projectCategory', c.project_category,
            'projectTitle', c.project_title,
            'projectDetails', c.project_details,
            'targetTimeline', c.target_timeline,
            'budgetRange', c.budget_range,
            'preferredChannel', c.preferred_channel,
            'contactHandle', c.contact_handle,
            'attachmentName', c.attachment_name,
            'attachmentSize', c.attachment_size,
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
  v_existing public.client_reservations;
  v_next_status text;
  v_row public.client_reservations;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select * into v_existing
  from public.client_reservations
  where id = p_id;

  if v_existing.id is null then
    return null;
  end if;

  v_next_status := coalesce(nullif(p_status, ''), v_existing.status);

  if v_next_status in ('pending', 'confirmed', 'in_progress') then
    perform pg_advisory_xact_lock(hashtext('khevcraft-res-date-' || v_existing.slot_date::text));
    if exists (
      select 1
      from public.client_reservations c
      where c.id <> p_id
        and c.slot_date = v_existing.slot_date
        and c.status in ('pending', 'confirmed', 'in_progress')
        and c.slot_time < v_existing.slot_end_time
        and v_existing.slot_time < c.slot_end_time
    ) then
      raise exception 'SLOT_OVERLAP' using errcode = '23505';
    end if;
  end if;

  update public.client_reservations
  set
    status = v_next_status,
    admin_note = left(trim(coalesce(p_admin_note, admin_note)), 300),
    meeting_url = left(trim(coalesce(p_meeting_url, meeting_url)), 300)
  where id = p_id
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'clientName', v_row.client_name,
    'clientEmail', v_row.client_email,
    'avatarUrl', v_row.avatar_url,
    'slotDate', to_char(v_row.slot_date, 'YYYY-MM-DD'),
    'slotTime', v_row.slot_time,
    'slotEndTime', v_row.slot_end_time,
    'projectCategory', v_row.project_category,
    'projectTitle', v_row.project_title,
    'projectDetails', v_row.project_details,
    'targetTimeline', v_row.target_timeline,
    'budgetRange', v_row.budget_range,
    'preferredChannel', v_row.preferred_channel,
    'contactHandle', v_row.contact_handle,
    'attachmentName', v_row.attachment_name,
    'attachmentSize', v_row.attachment_size,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;
