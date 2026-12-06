-- Expand private inquiry attachments to support PDF and Microsoft Word (.doc, .docx)

alter table public.reservation_attachments
  drop constraint if exists reservation_attachments_mime_type_check;

alter table public.reservation_attachments
  add constraint reservation_attachments_mime_type_check
  check (
    mime_type in (
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
  );

drop function if exists public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text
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
  p_attachment_mime text default 'application/pdf'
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
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text, text
) from public;
grant execute on function public.admin_create_reservation(
  text, uuid, text, text, text, date, text, text, text, text, text, text, text, text, text, integer, text, text
) to anon, authenticated, service_role;
