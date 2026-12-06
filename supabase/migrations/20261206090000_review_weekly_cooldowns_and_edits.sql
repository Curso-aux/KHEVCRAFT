-- Client Reviews: Weekly Cooldown (1/week per account, 1/week per anonymous device),
-- Admin Cooldown Reset, and Messenger-Style Edit with Preserved Original Comment.

-- 1. Edit history columns on public.client_reviews (intentionally public for anti-trolling transparency)
alter table public.client_reviews
  add column if not exists original_comment text null
    check (original_comment is null or char_length(trim(original_comment)) between 3 and 200),
  add column if not exists original_rating smallint null
    check (original_rating is null or original_rating between 1 and 5),
  add column if not exists edited_at timestamptz null,
  add column if not exists edit_count integer not null default 0
    check (edit_count >= 0);

-- 2. Private table for device/IP fingerprints (strictly server-only, zero anon/authenticated access)
create table if not exists public.review_fingerprints (
  id bigint generated always as identity primary key,
  review_id bigint not null unique references public.client_reviews(id) on delete cascade,
  user_id uuid null references auth.users(id) on delete set null,
  is_anonymous boolean not null default false,
  device_hash text not null default '',
  ip_hash text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists review_fingerprints_user_created_idx
  on public.review_fingerprints (user_id, created_at desc)
  where user_id is not null;

create index if not exists review_fingerprints_device_created_idx
  on public.review_fingerprints (device_hash, created_at desc)
  where is_anonymous = true and device_hash <> '';

create index if not exists review_fingerprints_ip_created_idx
  on public.review_fingerprints (ip_hash, created_at desc)
  where is_anonymous = true and ip_hash <> '';

revoke all on public.review_fingerprints from public, anon, authenticated;
grant select, insert, update, delete on public.review_fingerprints to service_role;
grant usage, select on sequence public.review_fingerprints_id_seq to service_role;
alter table public.review_fingerprints enable row level security;

-- Backfill existing Google reviews into review_fingerprints so weekly limits & editing apply cleanly
insert into public.review_fingerprints (review_id, user_id, is_anonymous, device_hash, ip_hash, created_at)
select r.id, r.user_id, r.is_anonymous, '', '', r.created_at
from public.client_reviews r
on conflict (review_id) do nothing;

-- 3. Singleton table tracking global Admin "Reset All Cooldowns" timestamp
create table if not exists public.review_cooldown_state (
  id smallint primary key default 1 check (id = 1),
  reset_at timestamptz not null default '1970-01-01T00:00:00Z',
  updated_at timestamptz not null default now()
);

insert into public.review_cooldown_state (id, reset_at)
values (1, '1970-01-01T00:00:00Z')
on conflict (id) do nothing;

revoke all on public.review_cooldown_state from public, anon, authenticated;
grant select, insert, update, delete on public.review_cooldown_state to service_role;
alter table public.review_cooldown_state enable row level security;

-- 4. Replace admin_create_review with weekly per-account & per-anonymous-device cooldown enforcement
drop function if exists public.admin_create_review(
  text, uuid, text, text, text, text, smallint, text, boolean
);

create or replace function public.admin_create_review(
  p_token text,
  p_user_id uuid,
  p_author_name text,
  p_author_role text,
  p_avatar_url text,
  p_auth_provider text,
  p_rating smallint,
  p_comment text,
  p_is_anonymous boolean,
  p_device_hash text default '',
  p_ip_hash text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reset_at timestamptz;
  v_cutoff timestamptz;
  v_last_at timestamptz;
  v_next_allowed timestamptz;
  v_row public.client_reviews;
  v_dev text;
  v_ip text;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;

  if p_comment is null or char_length(trim(p_comment)) < 3 or char_length(trim(p_comment)) > 200 then
    raise exception 'Comment must be between 3 and 200 characters';
  end if;

  select coalesce(s.reset_at, '1970-01-01T00:00:00Z'::timestamptz)
    into v_reset_at
  from public.review_cooldown_state s
  where s.id = 1;

  v_cutoff := greatest(now() - interval '7 days', coalesce(v_reset_at, '1970-01-01T00:00:00Z'::timestamptz));
  v_dev := left(trim(coalesce(p_device_hash, '')), 128);
  v_ip := left(trim(coalesce(p_ip_hash, '')), 128);

  if coalesce(p_is_anonymous, false) = false then
    if p_user_id is null then
      raise exception 'Google login required for non-anonymous reviews';
    end if;

    perform pg_advisory_xact_lock(hashtext('khevcraft-rev-user-' || p_user_id::text));

    select max(r.created_at) into v_last_at
    from public.client_reviews r
    where r.user_id = p_user_id
      and r.is_anonymous = false
      and r.created_at > v_cutoff;

    if v_last_at is not null then
      v_next_allowed := v_last_at + interval '7 days';
      raise exception 'ACCOUNT_COOLDOWN|%', to_char(v_next_allowed at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        using errcode = 'P0001';
    end if;
  else
    if v_dev <> '' then
      perform pg_advisory_xact_lock(hashtext('khevcraft-rev-dev-' || v_dev));
    end if;

    select max(f.created_at) into v_last_at
    from public.review_fingerprints f
    where f.is_anonymous = true
      and f.created_at > v_cutoff
      and (
        (v_dev <> '' and f.device_hash = v_dev)
        or (v_ip <> '' and f.ip_hash = v_ip)
      );

    if v_last_at is not null then
      v_next_allowed := v_last_at + interval '7 days';
      raise exception 'DEVICE_COOLDOWN|%', to_char(v_next_allowed at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        using errcode = 'P0001';
    end if;
  end if;

  insert into public.client_reviews (
    user_id,
    author_name,
    author_role,
    avatar_url,
    auth_provider,
    rating,
    comment,
    is_anonymous,
    is_visible
  ) values (
    case when p_is_anonymous then null else p_user_id end,
    case when p_is_anonymous then 'Anonymous' else left(trim(coalesce(p_author_name, 'Client')), 80) end,
    case when p_is_anonymous then '' else left(trim(coalesce(p_author_role, '')), 60) end,
    case when p_is_anonymous then '' else left(trim(coalesce(p_avatar_url, '')), 500) end,
    case when p_is_anonymous then 'anonymous' else coalesce(p_auth_provider, 'google') end,
    p_rating,
    left(trim(p_comment), 200),
    coalesce(p_is_anonymous, false),
    true
  )
  returning * into v_row;

  insert into public.review_fingerprints (
    review_id,
    user_id,
    is_anonymous,
    device_hash,
    ip_hash,
    created_at
  ) values (
    v_row.id,
    case when p_is_anonymous then null else p_user_id end,
    coalesce(p_is_anonymous, false),
    v_dev,
    v_ip,
    v_row.created_at
  );

  return jsonb_build_object(
    'id', v_row.id,
    'authorName', v_row.author_name,
    'authorRole', v_row.author_role,
    'avatarUrl', v_row.avatar_url,
    'authProvider', v_row.auth_provider,
    'rating', v_row.rating,
    'comment', v_row.comment,
    'originalComment', v_row.original_comment,
    'originalRating', v_row.original_rating,
    'editedAt', v_row.edited_at,
    'editCount', v_row.edit_count,
    'isAnonymous', v_row.is_anonymous,
    'isVisible', v_row.is_visible,
    'canEdit', true,
    'createdAt', v_row.created_at
  );
end;
$$;

revoke all on function public.admin_create_review(
  text, uuid, text, text, text, text, smallint, text, boolean, text, text
) from public;
grant execute on function public.admin_create_review(
  text, uuid, text, text, text, text, smallint, text, boolean, text, text
) to anon, authenticated, service_role;

-- 5. Author edit RPC: preserves the very first original_comment & original_rating permanently
create or replace function public.admin_edit_review(
  p_token text,
  p_id bigint,
  p_user_id uuid,
  p_device_hash text,
  p_comment text,
  p_rating smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.client_reviews;
  v_fp public.review_fingerprints;
  v_clean_comment text;
  v_next_rating smallint;
  v_row public.client_reviews;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_clean_comment := left(trim(coalesce(p_comment, '')), 200);
  if char_length(v_clean_comment) < 3 or char_length(v_clean_comment) > 200 then
    raise exception 'Comment must be between 3 and 200 characters';
  end if;

  if p_rating is not null and (p_rating < 1 or p_rating > 5) then
    raise exception 'Rating must be between 1 and 5';
  end if;

  select * into v_existing
  from public.client_reviews
  where id = p_id;

  if v_existing.id is null then
    return null;
  end if;

  select * into v_fp
  from public.review_fingerprints
  where review_id = p_id;

  if v_existing.is_anonymous = false then
    if p_user_id is null or v_existing.user_id is distinct from p_user_id then
      raise exception 'FORBIDDEN_EDIT' using errcode = '42501';
    end if;
  else
    if coalesce(trim(p_device_hash), '') = ''
       or v_fp.id is null
       or v_fp.device_hash = ''
       or v_fp.device_hash <> trim(p_device_hash) then
      raise exception 'FORBIDDEN_EDIT' using errcode = '42501';
    end if;
  end if;

  v_next_rating := coalesce(p_rating, v_existing.rating);

  if v_clean_comment = v_existing.comment and v_next_rating = v_existing.rating then
    return jsonb_build_object(
      'id', v_existing.id,
      'authorName', v_existing.author_name,
      'authorRole', v_existing.author_role,
      'avatarUrl', v_existing.avatar_url,
      'authProvider', v_existing.auth_provider,
      'rating', v_existing.rating,
      'comment', v_existing.comment,
      'originalComment', v_existing.original_comment,
      'originalRating', v_existing.original_rating,
      'editedAt', v_existing.edited_at,
      'editCount', v_existing.edit_count,
      'isAnonymous', v_existing.is_anonymous,
      'isVisible', v_existing.is_visible,
      'canEdit', true,
      'createdAt', v_existing.created_at
    );
  end if;

  update public.client_reviews
  set
    original_comment = coalesce(original_comment, comment),
    original_rating = coalesce(original_rating, rating),
    comment = v_clean_comment,
    rating = v_next_rating,
    edited_at = now(),
    edit_count = edit_count + 1
  where id = p_id
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'authorName', v_row.author_name,
    'authorRole', v_row.author_role,
    'avatarUrl', v_row.avatar_url,
    'authProvider', v_row.auth_provider,
    'rating', v_row.rating,
    'comment', v_row.comment,
    'originalComment', v_row.original_comment,
    'originalRating', v_row.original_rating,
    'editedAt', v_row.edited_at,
    'editCount', v_row.edit_count,
    'isAnonymous', v_row.is_anonymous,
    'isVisible', v_row.is_visible,
    'canEdit', true,
    'createdAt', v_row.created_at
  );
end;
$$;

revoke all on function public.admin_edit_review(text, bigint, uuid, text, text, smallint) from public;
grant execute on function public.admin_edit_review(text, bigint, uuid, text, text, smallint) to anon, authenticated, service_role;

-- 6. Server-only RPC to inspect caller ownership (editableIds) & weekly cooldown windows
create or replace function public.admin_get_reviewer_state(
  p_token text,
  p_user_id uuid default null,
  p_device_hash text default '',
  p_ip_hash text default ''
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_reset_at timestamptz;
  v_cutoff timestamptz;
  v_account_last timestamptz;
  v_device_last timestamptz;
  v_dev text;
  v_ip text;
  v_editable jsonb;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select coalesce(s.reset_at, '1970-01-01T00:00:00Z'::timestamptz)
    into v_reset_at
  from public.review_cooldown_state s
  where s.id = 1;

  v_cutoff := greatest(now() - interval '7 days', coalesce(v_reset_at, '1970-01-01T00:00:00Z'::timestamptz));
  v_dev := left(trim(coalesce(p_device_hash, '')), 128);
  v_ip := left(trim(coalesce(p_ip_hash, '')), 128);

  if p_user_id is not null then
    select max(r.created_at) into v_account_last
    from public.client_reviews r
    where r.user_id = p_user_id
      and r.is_anonymous = false
      and r.created_at > v_cutoff;
  end if;

  if v_dev <> '' or v_ip <> '' then
    select max(f.created_at) into v_device_last
    from public.review_fingerprints f
    where f.is_anonymous = true
      and f.created_at > v_cutoff
      and (
        (v_dev <> '' and f.device_hash = v_dev)
        or (v_ip <> '' and f.ip_hash = v_ip)
      );
  end if;

  select coalesce(jsonb_agg(r.id), '[]'::jsonb) into v_editable
  from public.client_reviews r
  left join public.review_fingerprints f on f.review_id = r.id
  where (
    p_user_id is not null and r.is_anonymous = false and r.user_id = p_user_id
  ) or (
    v_dev <> '' and r.is_anonymous = true and f.device_hash = v_dev
  );

  return jsonb_build_object(
    'editableReviewIds', coalesce(v_editable, '[]'::jsonb),
    'accountNextAllowedAt', case when v_account_last is not null then v_account_last + interval '7 days' else null end,
    'anonymousNextAllowedAt', case when v_device_last is not null then v_device_last + interval '7 days' else null end,
    'cooldownResetAt', v_reset_at
  );
end;
$$;

revoke all on function public.admin_get_reviewer_state(text, uuid, text, text) from public;
grant execute on function public.admin_get_reviewer_state(text, uuid, text, text) to anon, authenticated, service_role;

-- 7. Admin RPC: Reset all account & anonymous device commenting cooldowns immediately
create or replace function public.admin_reset_review_cooldowns(p_token text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  insert into public.review_cooldown_state (id, reset_at, updated_at)
  values (1, v_now, v_now)
  on conflict (id) do update set
    reset_at = excluded.reset_at,
    updated_at = excluded.updated_at;

  return v_now;
end;
$$;

revoke all on function public.admin_reset_review_cooldowns(text) from public;
grant execute on function public.admin_reset_review_cooldowns(text) to anon, authenticated, service_role;

-- 8. Update admin_list_reviews & admin_set_review_visibility to include edit history fields
create or replace function public.admin_list_reviews(p_token text)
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
          'id', r.id,
          'authorName', r.author_name,
          'authorRole', r.author_role,
          'avatarUrl', r.avatar_url,
          'authProvider', r.auth_provider,
          'rating', r.rating,
          'comment', r.comment,
          'originalComment', r.original_comment,
          'originalRating', r.original_rating,
          'editedAt', r.edited_at,
          'editCount', r.edit_count,
          'isAnonymous', r.is_anonymous,
          'isVisible', r.is_visible,
          'createdAt', r.created_at
        )
        order by r.created_at desc, r.id desc
      )
      from public.client_reviews r
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.admin_set_review_visibility(
  p_token text,
  p_id bigint,
  p_visible boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.client_reviews;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  update public.client_reviews
  set is_visible = coalesce(p_visible, true)
  where id = p_id
  returning * into v_row;

  if v_row.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'authorName', v_row.author_name,
    'authorRole', v_row.author_role,
    'avatarUrl', v_row.avatar_url,
    'authProvider', v_row.auth_provider,
    'rating', v_row.rating,
    'comment', v_row.comment,
    'originalComment', v_row.original_comment,
    'originalRating', v_row.original_rating,
    'editedAt', v_row.edited_at,
    'editCount', v_row.edit_count,
    'isAnonymous', v_row.is_anonymous,
    'isVisible', v_row.is_visible,
    'createdAt', v_row.created_at
  );
end;
$$;
