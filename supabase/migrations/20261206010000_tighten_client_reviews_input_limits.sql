-- Tighten client review comment limit to 200 characters and role limit to 60 characters
alter table public.client_reviews
  drop constraint if exists client_reviews_comment_check;

alter table public.client_reviews
  add constraint client_reviews_comment_check
  check (char_length(trim(comment)) between 3 and 200);

alter table public.client_reviews
  drop constraint if exists client_reviews_author_role_check;

alter table public.client_reviews
  add constraint client_reviews_author_role_check
  check (char_length(trim(author_role)) <= 60);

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

  if p_comment is null or char_length(trim(p_comment)) < 3 or char_length(trim(p_comment)) > 200 then
    raise exception 'Comment must be between 3 and 200 characters';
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
