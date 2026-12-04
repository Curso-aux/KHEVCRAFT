-- Token-protected server-only admin RPCs for environments using publishable key + server write token
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_write_tokens (
  id bigint generated always as identity primary key,
  token_sha256 text not null unique check (token_sha256 ~ '^[0-9a-f]{64}$'),
  label text not null default 'cloudflare-worker',
  created_at timestamptz not null default now()
);
revoke all on private.admin_write_tokens from public, anon, authenticated;

create or replace function private.is_valid_admin_token(p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_token is not null
    and length(p_token) >= 64
    and exists (
      select 1 from private.admin_write_tokens t
      where t.token_sha256 = encode(extensions.digest(p_token, 'sha256'), 'hex')
    );
$$;
revoke all on function private.is_valid_admin_token(text) from public, anon, authenticated;

create or replace function public.admin_save_portfolio(p_token text, payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  perform public.replace_portfolio_data(payload);
end;
$$;
revoke all on function public.admin_save_portfolio(text, jsonb) from public;
grant execute on function public.admin_save_portfolio(text, jsonb) to anon, authenticated, service_role;

create or replace function public.admin_save_photo(
  p_token text,
  p_filename text,
  p_kind text,
  p_alt_text text,
  p_mime_type text,
  p_size_bytes integer,
  p_content_base64 text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  if not private.is_valid_admin_token(p_token) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_filename !~ '^[a-zA-Z0-9._-]+$' then
    raise exception 'Invalid filename';
  end if;
  if p_size_bytes is null or p_size_bytes <= 0 or p_size_bytes > 8388608 then
    raise exception 'Invalid file size';
  end if;

  v_url := '/api/uploads/' || p_filename;

  insert into public.photos (
    filename, kind, alt_text, mime_type, size_bytes,
    storage_bucket, storage_path, public_url, content_base64
  ) values (
    p_filename, coalesce(p_kind, 'upload'), coalesce(p_alt_text, ''), p_mime_type, p_size_bytes,
    null, null, v_url, p_content_base64
  )
  on conflict (filename) do update set
    kind = excluded.kind,
    alt_text = excluded.alt_text,
    mime_type = excluded.mime_type,
    size_bytes = excluded.size_bytes,
    storage_bucket = null,
    storage_path = null,
    public_url = excluded.public_url,
    content_base64 = excluded.content_base64;

  return v_url;
end;
$$;
revoke all on function public.admin_save_photo(text, text, text, text, text, integer, text) from public;
grant execute on function public.admin_save_photo(text, text, text, text, text, integer, text) to anon, authenticated, service_role;

create or replace function public.admin_get_projects(p_token text)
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
          'slug', p.slug,
          'title', p.title,
          'tagline', p.tagline,
          'description', p.description,
          'role', p.role,
          'year', p.year,
          'accent', p.accent_color,
          'cover', p.cover_url,
          'liveUrl', nullif(p.live_url, ''),
          'repoUrl', nullif(p.repo_url, ''),
          'published', p.published,
          'stack', coalesce(
            (
              select jsonb_agg(pts.technology order by pts.sort_order)
              from public.project_tech_stack pts
              where pts.project_id = p.id
            ),
            '[]'::jsonb
          ),
          'gallery', coalesce(
            (
              select jsonb_agg(pg.image_url order by pg.sort_order)
              from public.project_gallery pg
              where pg.project_id = p.id
            ),
            jsonb_build_array(p.cover_url)
          )
        )
        order by p.sort_order
      )
      from public.projects p
    ),
    '[]'::jsonb
  );
end;
$$;
revoke all on function public.admin_get_projects(text) from public;
grant execute on function public.admin_get_projects(text) to anon, authenticated, service_role;
