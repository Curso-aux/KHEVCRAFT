-- Client Ratings & Reviews table (verified Google OAuth PFP + Anonymous comments + Admin Hide/Delete)
create table if not exists public.client_reviews (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  author_role text not null default '',
  avatar_url text not null default '',
  auth_provider text not null default 'anonymous' check (auth_provider in ('google', 'anonymous')),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) between 3 and 1000),
  is_anonymous boolean not null default false,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists client_reviews_visible_created_idx
  on public.client_reviews (is_visible, created_at desc);

create index if not exists client_reviews_user_id_idx
  on public.client_reviews (user_id);

create trigger client_reviews_set_updated_at
  before update on public.client_reviews
  for each row execute function public.set_updated_at();

revoke all on public.client_reviews from public, anon, authenticated;
grant select on public.client_reviews to anon, authenticated;
grant select, insert, update, delete on public.client_reviews to service_role;
grant usage, select on sequence public.client_reviews_id_seq to service_role;

alter table public.client_reviews enable row level security;

create policy "Public read access to visible client reviews"
  on public.client_reviews for select
  to anon, authenticated
  using (is_visible = true);

create or replace function public.admin_create_review(
  p_token text,
  p_user_id uuid,
  p_author_name text,
  p_author_role text,
  p_avatar_url text,
  p_auth_provider text,
  p_rating smallint,
  p_comment text,
  p_is_anonymous boolean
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

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;

  if p_comment is null or char_length(trim(p_comment)) < 3 or char_length(trim(p_comment)) > 1000 then
    raise exception 'Comment must be between 3 and 1000 characters';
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
    case when p_is_anonymous then '' else left(trim(coalesce(p_author_role, '')), 80) end,
    case when p_is_anonymous then '' else left(trim(coalesce(p_avatar_url, '')), 500) end,
    case when p_is_anonymous then 'anonymous' else coalesce(p_auth_provider, 'google') end,
    p_rating,
    trim(p_comment),
    coalesce(p_is_anonymous, false),
    true
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'authorName', v_row.author_name,
    'authorRole', v_row.author_role,
    'avatarUrl', v_row.avatar_url,
    'authProvider', v_row.auth_provider,
    'rating', v_row.rating,
    'comment', v_row.comment,
    'isAnonymous', v_row.is_anonymous,
    'isVisible', v_row.is_visible,
    'createdAt', v_row.created_at
  );
end;
$$;
revoke all on function public.admin_create_review(text, uuid, text, text, text, text, smallint, text, boolean) from public;
grant execute on function public.admin_create_review(text, uuid, text, text, text, text, smallint, text, boolean) to anon, authenticated, service_role;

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
revoke all on function public.admin_list_reviews(text) from public;
grant execute on function public.admin_list_reviews(text) to anon, authenticated, service_role;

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
    'isAnonymous', v_row.is_anonymous,
    'isVisible', v_row.is_visible,
    'createdAt', v_row.created_at
  );
end;
$$;
revoke all on function public.admin_set_review_visibility(text, bigint, boolean) from public;
grant execute on function public.admin_set_review_visibility(text, bigint, boolean) to anon, authenticated, service_role;

create or replace function public.admin_delete_review(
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

  delete from public.client_reviews where id = p_id;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;
revoke all on function public.admin_delete_review(text, bigint) from public;
grant execute on function public.admin_delete_review(text, bigint) to anon, authenticated, service_role;

update public.navigation_links set sort_order = 4 where href = '#contact';
insert into public.navigation_links (label, href, sort_order, is_active)
values ('Reviews', '#reviews', 3, true)
on conflict (href) do update set
  label = excluded.label,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;
