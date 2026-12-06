-- Two-Factor Admin Login OTP Challenges (Strictly Server-Only, Single-Use, 5-Min Expiry)

create table if not exists public.admin_otp_challenges (
  id text primary key check (char_length(id) between 16 and 128),
  otp_hash text not null check (char_length(otp_hash) = 64),
  recipient_email text not null check (char_length(recipient_email) <= 160),
  attempts smallint not null default 0 check (attempts >= 0),
  max_attempts smallint not null default 5 check (max_attempts between 1 and 10),
  expires_at timestamptz not null,
  consumed_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists admin_otp_challenges_expires_idx
  on public.admin_otp_challenges (expires_at);

revoke all on public.admin_otp_challenges from public, anon, authenticated;
grant select, insert, update, delete on public.admin_otp_challenges to service_role;
alter table public.admin_otp_challenges enable row level security;

-- Create a new OTP challenge (also prunes expired challenges & invalidates any prior unconsumed challenges)
create or replace function public.admin_create_otp_challenge(
  p_token text,
  p_challenge_id text,
  p_otp_hash text,
  p_recipient_email text,
  p_ttl_seconds integer default 300
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expires_at timestamptz;
  v_ttl integer;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_ttl := greatest(60, least(coalesce(p_ttl_seconds, 300), 900));
  v_expires_at := now() + make_interval(secs => v_ttl);

  -- Clean up old challenges older than 1 day
  delete from public.admin_otp_challenges
  where expires_at < now() - interval '1 day';

  -- Invalidate any active unconsumed challenges so only the newest OTP is valid
  update public.admin_otp_challenges
  set consumed_at = now()
  where consumed_at is null;

  insert into public.admin_otp_challenges (
    id,
    otp_hash,
    recipient_email,
    attempts,
    max_attempts,
    expires_at,
    consumed_at
  ) values (
    p_challenge_id,
    p_otp_hash,
    left(trim(coalesce(p_recipient_email, '')), 160),
    0,
    5,
    v_expires_at,
    null
  );

  return jsonb_build_object(
    'challengeId', p_challenge_id,
    'expiresAt', v_expires_at
  );
end;
$$;

revoke all on function public.admin_create_otp_challenge(text, text, text, text, integer) from public;
grant execute on function public.admin_create_otp_challenge(text, text, text, text, integer) to anon, authenticated, service_role;

-- Verify and atomically consume an OTP challenge
create or replace function public.admin_verify_otp_challenge(
  p_token text,
  p_challenge_id text,
  p_otp_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.admin_otp_challenges;
  v_remaining integer;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select * into v_row
  from public.admin_otp_challenges
  where id = p_challenge_id
  for update;

  if v_row.id is null or v_row.consumed_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'INVALID');
  end if;

  if v_row.expires_at <= now() then
    update public.admin_otp_challenges
    set consumed_at = now()
    where id = p_challenge_id;
    return jsonb_build_object('ok', false, 'reason', 'EXPIRED');
  end if;

  if v_row.attempts >= v_row.max_attempts then
    update public.admin_otp_challenges
    set consumed_at = now()
    where id = p_challenge_id;
    return jsonb_build_object('ok', false, 'reason', 'LOCKED', 'remaining', 0);
  end if;

  if v_row.otp_hash = p_otp_hash then
    update public.admin_otp_challenges
    set consumed_at = now()
    where id = p_challenge_id;
    return jsonb_build_object('ok', true, 'reason', 'VERIFIED');
  end if;

  update public.admin_otp_challenges
  set
    attempts = attempts + 1,
    consumed_at = case when attempts + 1 >= max_attempts then now() else null end
  where id = p_challenge_id
  returning * into v_row;

  v_remaining := greatest(0, v_row.max_attempts - v_row.attempts);

  return jsonb_build_object(
    'ok', false,
    'reason', case when v_remaining = 0 then 'LOCKED' else 'MISMATCH' end,
    'remaining', v_remaining
  );
end;
$$;

revoke all on function public.admin_verify_otp_challenge(text, text, text) from public;
grant execute on function public.admin_verify_otp_challenge(text, text, text) to anon, authenticated, service_role;
