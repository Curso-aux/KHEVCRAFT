-- KHEVCRAFT Normalized Portfolio Schema
-- Applied to Supabase project: fnrmfmknaobsirxjfhsj
-- Tables: photos, site_settings, navigation_links, profiles, contact_info, skills, projects, project_tech_stack, project_gallery

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Photos / Media Assets
create table if not exists public.photos (
  id bigint generated always as identity primary key,
  filename text not null unique,
  kind text not null check (kind in ('profile', 'project_cover', 'project_gallery', 'upload')),
  alt_text text not null default '',
  mime_type text not null check (mime_type in ('image/png', 'image/jpeg', 'image/webp', 'image/svg+xml')),
  size_bytes integer not null check (size_bytes > 0),
  storage_bucket text,
  storage_path text,
  public_url text not null,
  content_base64 text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists photos_kind_idx on public.photos (kind);
create index if not exists photos_public_url_idx on public.photos (public_url);

create trigger photos_set_updated_at
  before update on public.photos
  for each row execute function public.set_updated_at();

-- 2. Site Settings & Metadata
create table if not exists public.site_settings (
  id bigint generated always as identity primary key,
  slug text not null unique default 'default',
  brand text not null,
  site_title text not null,
  site_description text not null,
  hero_eyebrow text not null default 'Selected Projects',
  contact_heading text not null default 'Let''s build something memorable.',
  copyright_year integer not null default 2026 check (copyright_year between 2000 and 2100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- 3. Navigation Links
create table if not exists public.navigation_links (
  id bigint generated always as identity primary key,
  label text not null,
  href text not null unique,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists navigation_links_active_sort_idx
  on public.navigation_links (is_active, sort_order);

create trigger navigation_links_set_updated_at
  before update on public.navigation_links
  for each row execute function public.set_updated_at();

-- 4. Developer Profile / Resume
create table if not exists public.profiles (
  id bigint generated always as identity primary key,
  slug text not null unique default 'owner',
  brand text not null,
  full_name text not null,
  short_name text not null,
  age integer not null check (age between 1 and 120),
  address text not null,
  current_year text not null,
  school text not null,
  program text not null,
  objective text not null,
  photo_id bigint references public.photos(id) on delete set null,
  photo_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_photo_id_idx on public.profiles (photo_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 5. Contact Information & Developer Socials
create table if not exists public.contact_info (
  id bigint generated always as identity primary key,
  profile_id bigint not null unique references public.profiles(id) on delete cascade,
  email text not null,
  phone text not null,
  facebook_name text not null,
  facebook_url text not null default '',
  github_url text not null default '',
  linkedin_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger contact_info_set_updated_at
  before update on public.contact_info
  for each row execute function public.set_updated_at();

-- 6. Technical Skills
create table if not exists public.skills (
  id bigint generated always as identity primary key,
  profile_id bigint not null references public.profiles(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Front-End', 'Back-End & Database')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint skills_profile_name_category_unique unique (profile_id, name, category)
);

create index if not exists skills_profile_sort_idx on public.skills (profile_id, sort_order);

create trigger skills_set_updated_at
  before update on public.skills
  for each row execute function public.set_updated_at();

-- 7. Projects
create table if not exists public.projects (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  tagline text not null default '',
  description text not null default '',
  role text not null default 'Developer',
  year integer not null check (year between 1990 and 2100),
  accent_color text not null default '#E8173A' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  cover_photo_id bigint references public.photos(id) on delete set null,
  cover_url text not null,
  live_url text not null default '',
  repo_url text not null default '',
  published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_cover_photo_id_idx on public.projects (cover_photo_id);
create index if not exists projects_published_sort_idx on public.projects (published, sort_order);

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- 8. Project Tech Stack Tags
create table if not exists public.project_tech_stack (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects(id) on delete cascade,
  technology text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint project_tech_stack_project_tech_unique unique (project_id, technology)
);

create index if not exists project_tech_stack_project_sort_idx
  on public.project_tech_stack (project_id, sort_order);

-- 9. Project Gallery Images
create table if not exists public.project_gallery (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects(id) on delete cascade,
  photo_id bigint references public.photos(id) on delete set null,
  image_url text not null,
  caption text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists project_gallery_project_sort_idx
  on public.project_gallery (project_id, sort_order);
create index if not exists project_gallery_photo_id_idx
  on public.project_gallery (photo_id);

-- Least-privilege grants & Row Level Security
revoke all on public.photos, public.site_settings, public.navigation_links,
  public.profiles, public.contact_info, public.skills, public.projects,
  public.project_tech_stack, public.project_gallery
  from public, anon, authenticated;

grant select on public.photos, public.site_settings, public.navigation_links,
  public.profiles, public.contact_info, public.skills, public.projects,
  public.project_tech_stack, public.project_gallery
  to anon, authenticated;

grant select, insert, update, delete on public.photos, public.site_settings,
  public.navigation_links, public.profiles, public.contact_info, public.skills,
  public.projects, public.project_tech_stack, public.project_gallery
  to service_role;

grant usage, select on all sequences in schema public to service_role;

alter table public.photos enable row level security;
alter table public.site_settings enable row level security;
alter table public.navigation_links enable row level security;
alter table public.profiles enable row level security;
alter table public.contact_info enable row level security;
alter table public.skills enable row level security;
alter table public.projects enable row level security;
alter table public.project_tech_stack enable row level security;
alter table public.project_gallery enable row level security;

create policy "Public read access to photos"
  on public.photos for select to anon, authenticated using (true);

create policy "Public read access to site settings"
  on public.site_settings for select to anon, authenticated using (true);

create policy "Public read access to active navigation links"
  on public.navigation_links for select to anon, authenticated using (is_active = true);

create policy "Public read access to profiles"
  on public.profiles for select to anon, authenticated using (true);

create policy "Public read access to contact info"
  on public.contact_info for select to anon, authenticated using (true);

create policy "Public read access to skills"
  on public.skills for select to anon, authenticated using (true);

create policy "Public read access to published projects"
  on public.projects for select to anon, authenticated using (published = true);

create policy "Public read access to published project tech stacks"
  on public.project_tech_stack for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.published = true));

create policy "Public read access to published project gallery"
  on public.project_gallery for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.published = true));

-- Atomic Server-Only Portfolio Sync RPC (SECURITY INVOKER, service_role ONLY)
create or replace function public.replace_portfolio_data(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile jsonb := payload->'profile';
  v_contact jsonb := payload->'profile'->'contact';
  v_skills jsonb := coalesce(payload->'profile'->'skills', '[]'::jsonb);
  v_projects jsonb := coalesce(payload->'projects', '[]'::jsonb);
  v_profile_id bigint;
  v_profile_photo_id bigint;
  v_skill jsonb;
  v_skill_idx integer := 0;
  v_proj jsonb;
  v_proj_idx integer := 0;
  v_proj_id bigint;
  v_cover_photo_id bigint;
  v_tech text;
  v_tech_idx integer;
  v_gallery_url text;
  v_gallery_idx integer;
  v_gallery_photo_id bigint;
begin
  if v_profile is null or jsonb_typeof(v_projects) <> 'array' or jsonb_array_length(v_projects) = 0 then
    raise exception 'Portfolio payload must include profile and at least one project';
  end if;

  select id into v_profile_photo_id
  from public.photos
  where public_url = (v_profile->>'photo')
     or filename = regexp_replace(coalesce(v_profile->>'photo', ''), '^.*/', '')
  limit 1;

  insert into public.profiles (
    slug, brand, full_name, short_name, age, address,
    current_year, school, program, objective, photo_id, photo_url
  ) values (
    'owner',
    v_profile->>'brand',
    v_profile->>'name',
    v_profile->>'shortName',
    (v_profile->>'age')::integer,
    v_profile->>'address',
    v_profile->>'currentYear',
    v_profile->>'school',
    v_profile->>'program',
    v_profile->>'objective',
    v_profile_photo_id,
    v_profile->>'photo'
  )
  on conflict (slug) do update set
    brand = excluded.brand,
    full_name = excluded.full_name,
    short_name = excluded.short_name,
    age = excluded.age,
    address = excluded.address,
    current_year = excluded.current_year,
    school = excluded.school,
    program = excluded.program,
    objective = excluded.objective,
    photo_id = excluded.photo_id,
    photo_url = excluded.photo_url
  returning id into v_profile_id;

  update public.site_settings
  set brand = v_profile->>'brand'
  where slug = 'default';

  insert into public.contact_info (
    profile_id, email, phone, facebook_name, facebook_url, github_url, linkedin_url
  ) values (
    v_profile_id,
    coalesce(v_contact->>'email', ''),
    coalesce(v_contact->>'phone', ''),
    coalesce(v_contact->>'facebook', ''),
    coalesce(v_contact->>'facebookUrl', ''),
    coalesce(v_contact->>'githubUrl', ''),
    coalesce(v_contact->>'linkedinUrl', '')
  )
  on conflict (profile_id) do update set
    email = excluded.email,
    phone = excluded.phone,
    facebook_name = excluded.facebook_name,
    facebook_url = excluded.facebook_url,
    github_url = excluded.github_url,
    linkedin_url = excluded.linkedin_url;

  delete from public.skills where profile_id = v_profile_id;
  for v_skill in select * from jsonb_array_elements(v_skills) loop
    v_skill_idx := v_skill_idx + 1;
    insert into public.skills (profile_id, name, category, sort_order)
    values (
      v_profile_id,
      v_skill->>'name',
      v_skill->>'category',
      v_skill_idx
    )
    on conflict (profile_id, name, category) do update set
      sort_order = excluded.sort_order;
  end loop;

  delete from public.projects where id > 0;
  for v_proj in select * from jsonb_array_elements(v_projects) loop
    v_proj_idx := v_proj_idx + 1;

    select id into v_cover_photo_id
    from public.photos
    where public_url = (v_proj->>'cover')
       or filename = regexp_replace(coalesce(v_proj->>'cover', ''), '^.*/', '')
    limit 1;

    insert into public.projects (
      slug, title, tagline, description, role, year, accent_color,
      cover_photo_id, cover_url, live_url, repo_url, published, sort_order
    ) values (
      v_proj->>'slug',
      v_proj->>'title',
      coalesce(v_proj->>'tagline', ''),
      coalesce(v_proj->>'description', ''),
      coalesce(v_proj->>'role', 'Developer'),
      coalesce((v_proj->>'year')::integer, 2026),
      coalesce(v_proj->>'accent', '#E8173A'),
      v_cover_photo_id,
      v_proj->>'cover',
      coalesce(v_proj->>'liveUrl', ''),
      coalesce(v_proj->>'repoUrl', ''),
      coalesce((v_proj->>'published')::boolean, true),
      v_proj_idx
    )
    returning id into v_proj_id;

    v_tech_idx := 0;
    for v_tech in select value from jsonb_array_elements_text(coalesce(v_proj->'stack', '[]'::jsonb)) loop
      v_tech_idx := v_tech_idx + 1;
      insert into public.project_tech_stack (project_id, technology, sort_order)
      values (v_proj_id, v_tech, v_tech_idx)
      on conflict (project_id, technology) do update set
        sort_order = excluded.sort_order;
    end loop;

    v_gallery_idx := 0;
    for v_gallery_url in select value from jsonb_array_elements_text(coalesce(v_proj->'gallery', '[]'::jsonb)) loop
      v_gallery_idx := v_gallery_idx + 1;

      select id into v_gallery_photo_id
      from public.photos
      where public_url = v_gallery_url
         or filename = regexp_replace(coalesce(v_gallery_url, ''), '^.*/', '')
      limit 1;

      insert into public.project_gallery (project_id, photo_id, image_url, sort_order)
      values (v_proj_id, v_gallery_photo_id, v_gallery_url, v_gallery_idx);
    end loop;
  end loop;
end;
$$;

revoke all on function public.replace_portfolio_data(jsonb) from public, anon, authenticated;
grant execute on function public.replace_portfolio_data(jsonb) to service_role;
revoke all on function public.set_updated_at() from public, anon, authenticated;

-- Storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-media',
  'portfolio-media',
  true,
  8388608,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read access for portfolio media" on storage.objects;
create policy "Public read access for portfolio media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio-media');
