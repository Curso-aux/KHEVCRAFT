-- Safe Soft-Archiving for Client Inquiries + Strict Archive-First Permanent Delete Guard

alter table public.client_reservations
  add column if not exists is_archived boolean not null default false,
  add column if not exists archived_at timestamptz null;

create index if not exists client_reservations_archived_idx
  on public.client_reservations (is_archived, slot_date, slot_time);

-- Update partial unique index so archived inquiries never block new bookings
drop index if exists public.client_reservations_active_slot_uidx;
create unique index client_reservations_active_slot_uidx
  on public.client_reservations (slot_date, slot_time)
  where status in ('pending', 'confirmed', 'in_progress') and is_archived = false;

-- Public schedule & live queue excludes archived inquiries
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
        where c.is_archived = false
          and c.status in ('pending', 'confirmed', 'in_progress')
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
          where c.is_archived = false
            and c.status in ('pending', 'confirmed', 'in_progress')
            and c.slot_date >= p_from_date
          limit 50
        ) q
      ),
      '[]'::jsonb
    )
  );
end;
$$;

-- Update admin_create_reservation to ignore archived rows for overlap and active-cap checks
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

  perform pg_advisory_xact_lock(hashtext('khevcraft-res-date-' || p_slot_date::text));

  if exists (
    select 1
    from public.client_reservations c
    where c.slot_date = p_slot_date
      and c.is_archived = false
      and c.status in ('pending', 'confirmed', 'in_progress')
      and c.slot_time < v_end_time
      and p_slot_time < c.slot_end_time
  ) then
    raise exception 'SLOT_OVERLAP' using errcode = '23505';
  end if;

  select count(*) into v_active_count
  from public.client_reservations c
  where c.user_id = p_user_id
    and c.is_archived = false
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
    status,
    is_archived,
    archived_at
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
    'pending',
    false,
    null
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
    'isArchived', v_row.is_archived,
    'archivedAt', v_row.archived_at,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;

-- User's own inquiries list excludes archived rows so their view stays clean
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
          'isArchived', c.is_archived,
          'archivedAt', c.archived_at,
          'adminNote', c.admin_note,
          'meetingUrl', c.meeting_url,
          'createdAt', c.created_at
        )
        order by c.slot_date asc, c.slot_time asc, c.created_at desc
      )
      from public.client_reservations c
      where c.user_id = p_user_id
        and c.is_archived = false
    ),
    '[]'::jsonb
  );
end;
$$;

-- Admin list returns both active/past and archived inquiries with isArchived & archivedAt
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
            'isArchived', c.is_archived,
            'archivedAt', c.archived_at,
            'adminNote', c.admin_note,
            'meetingUrl', c.meeting_url,
            'createdAt', c.created_at
          )
          order by
            c.is_archived asc,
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

-- Replace admin_update_reservation to also support archiving / restoring cleanly
drop function if exists public.admin_update_reservation(text, bigint, text, text, text);

create or replace function public.admin_update_reservation(
  p_token text,
  p_id bigint,
  p_status text,
  p_admin_note text,
  p_meeting_url text,
  p_is_archived boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.client_reservations;
  v_next_status text;
  v_next_archived boolean;
  v_next_archived_at timestamptz;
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
  v_next_archived := coalesce(p_is_archived, v_existing.is_archived);
  v_next_archived_at := case
    when p_is_archived is null then v_existing.archived_at
    when p_is_archived = true then coalesce(v_existing.archived_at, now())
    else null
  end;

  -- Check overlap only if the resulting row is active AND not archived
  if v_next_archived = false and v_next_status in ('pending', 'confirmed', 'in_progress') then
    perform pg_advisory_xact_lock(hashtext('khevcraft-res-date-' || v_existing.slot_date::text));
    if exists (
      select 1
      from public.client_reservations c
      where c.id <> p_id
        and c.is_archived = false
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
    is_archived = v_next_archived,
    archived_at = v_next_archived_at,
    admin_note = case when p_admin_note is null then admin_note else left(trim(p_admin_note), 300) end,
    meeting_url = case when p_meeting_url is null then meeting_url else left(trim(p_meeting_url), 300) end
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
    'isArchived', v_row.is_archived,
    'archivedAt', v_row.archived_at,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;

revoke all on function public.admin_update_reservation(text, bigint, text, text, text, boolean) from public;
grant execute on function public.admin_update_reservation(text, bigint, text, text, text, boolean) to anon, authenticated, service_role;

-- Permanent delete ONLY works on already-archived inquiries, deleting strictly 1 row by ID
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

  if not exists (
    select 1 from public.client_reservations
    where id = p_id and is_archived = true
  ) then
    raise exception 'MUST_ARCHIVE_BEFORE_DELETE' using errcode = 'P0001';
  end if;

  delete from public.client_reservations
  where id = p_id
    and is_archived = true;

  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$$;
