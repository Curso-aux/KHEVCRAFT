-- Private Client Project Brief / Structure PDF Attachments
-- Stored strictly server-side with zero public/anon/authenticated access;
-- readable only by Owner Admin or the owning Google-authenticated client.

alter table public.client_reservations
  add column if not exists attachment_name text not null default ''
    check (char_length(attachment_name) <= 120),
  add column if not exists attachment_size integer not null default 0
    check (attachment_size between 0 and 5242880);

create table if not exists public.reservation_attachments (
  id bigint generated always as identity primary key,
  reservation_id bigint not null unique references public.client_reservations(id) on delete cascade,
  file_name text not null check (char_length(trim(file_name)) between 1 and 120),
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  content_bytes bytea not null,
  created_at timestamptz not null default now()
);

revoke all on public.reservation_attachments from public, anon, authenticated;
grant select, insert, update, delete on public.reservation_attachments to service_role;
grant usage, select on sequence public.reservation_attachments_id_seq to service_role;

alter table public.reservation_attachments enable row level security;

-- Replace old 14-arg signature cleanly so PostgREST has a single unambiguous RPC
drop function if exists public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text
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
  p_attachment_base64 text default ''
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
  v_has_pdf boolean;
  v_pdf_bytes bytea;
  v_clean_name text;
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

  v_has_pdf := coalesce(p_attachment_base64, '') <> '' and coalesce(p_attachment_size, 0) > 0;
  v_clean_name := left(trim(coalesce(p_attachment_name, '')), 120);

  if v_has_pdf then
    v_pdf_bytes := decode(p_attachment_base64, 'base64');
    if octet_length(v_pdf_bytes) < 5 or octet_length(v_pdf_bytes) > 5242880 then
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
    left(trim(coalesce(p_project_category, 'Web Application')), 60),
    left(trim(p_project_title), 80),
    left(trim(p_project_details), 500),
    left(trim(coalesce(p_target_timeline, 'Flexible')), 60),
    left(trim(coalesce(p_budget_range, 'Let''s Discuss')), 60),
    left(trim(coalesce(p_preferred_channel, 'Google Meet')), 40),
    left(trim(coalesce(p_contact_handle, '')), 80),
    case when v_has_pdf then v_clean_name else '' end,
    case when v_has_pdf then octet_length(v_pdf_bytes) else 0 end,
    'pending'
  )
  returning * into v_row;

  if v_has_pdf then
    insert into public.reservation_attachments (
      reservation_id,
      file_name,
      mime_type,
      size_bytes,
      content_bytes
    ) values (
      v_row.id,
      v_clean_name,
      'application/pdf',
      octet_length(v_pdf_bytes),
      v_pdf_bytes
    );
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
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text
) from public;
grant execute on function public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text
) to anon, authenticated, service_role;

-- Update admin_list_user_reservations to include attachment metadata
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

-- Update admin_list_reservations to include attachment metadata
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

-- Update admin_update_reservation to include attachment metadata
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
    'attachmentName', v_row.attachment_name,
    'attachmentSize', v_row.attachment_size,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'meetingUrl', v_row.meeting_url,
    'createdAt', v_row.created_at
  );
end;
$$;

-- Owner Admin: download/view any reservation's attached PDF
create or replace function public.admin_get_reservation_attachment(
  p_token text,
  p_reservation_id bigint
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_att public.reservation_attachments;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select * into v_att
  from public.reservation_attachments a
  where a.reservation_id = p_reservation_id;

  if v_att.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'fileName', v_att.file_name,
    'mimeType', v_att.mime_type,
    'sizeBytes', v_att.size_bytes,
    'contentBase64', replace(encode(v_att.content_bytes, 'base64'), E'\n', '')
  );
end;
$$;

revoke all on function public.admin_get_reservation_attachment(text, bigint) from public;
grant execute on function public.admin_get_reservation_attachment(text, bigint) to anon, authenticated, service_role;

-- Owning Client: download/view only their own reservation's attached PDF
create or replace function public.admin_get_user_reservation_attachment(
  p_token text,
  p_reservation_id bigint,
  p_user_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_att public.reservation_attachments;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select a.* into v_att
  from public.reservation_attachments a
  join public.client_reservations c on c.id = a.reservation_id
  where a.reservation_id = p_reservation_id
    and c.user_id = p_user_id;

  if v_att.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'fileName', v_att.file_name,
    'mimeType', v_att.mime_type,
    'sizeBytes', v_att.size_bytes,
    'contentBase64', replace(encode(v_att.content_bytes, 'base64'), E'\n', '')
  );
end;
$$;

revoke all on function public.admin_get_user_reservation_attachment(text, bigint, uuid) from public;
grant execute on function public.admin_get_user_reservation_attachment(text, bigint, uuid) to anon, authenticated, service_role;
