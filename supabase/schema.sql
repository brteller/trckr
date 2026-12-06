-- Trckr community feed schema. Run in the Supabase SQL editor.
-- Health logs stay on device in the MVP; only what a user posts reaches the server.

create extension if not exists pgcrypto;

-- Profiles ---------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  handle text unique not null,
  color text not null default '#6EF2C0',
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id and banned = false);

-- Posts ------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 500),
  photo_url text,
  weight_change_kg numeric,
  weeks int,
  streak int,
  compounds text[],
  milestone text,
  hidden boolean not null default false,
  report_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
alter table public.posts enable row level security;
create policy "posts readable" on public.posts for select using (hidden = false or author_id = auth.uid());
create policy "own posts insert" on public.posts for insert with check (
  author_id = auth.uid() and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.banned)
);
create policy "own posts delete" on public.posts for delete using (author_id = auth.uid());

-- Likes / comments / follows / blocks / reports -----------------------------
create table if not exists public.likes (
  post_id uuid references public.posts on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);
alter table public.likes enable row level security;
create policy "likes readable" on public.likes for select using (true);
create policy "own likes" on public.likes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.comments enable row level security;
create policy "comments readable" on public.comments for select using (hidden = false);
create policy "own comments insert" on public.comments for insert with check (author_id = auth.uid());
create policy "own comments delete" on public.comments for delete using (author_id = auth.uid());

-- Server-side text filter (mirrors src/lib/moderation.ts)
create or replace function public.reject_sourcing_post() returns trigger language plpgsql as $$
begin
  if lower(coalesce(new.caption, '')) ~ '(dm|pm|message|text|hmu)\s+me|selling|for sale|discount code|promo code|use code|vendor|supplier|sourc|telegram|whatsapp|wickr|venmo|cash ?app|zelle|https?://|www\.' then
    raise exception 'Posts can''t include sourcing, selling, links or contact details.';
  end if;
  return new;
end $$;
create or replace function public.reject_sourcing_comment() returns trigger language plpgsql as $$
begin
  if lower(new.body) ~ '(dm|pm|message|text|hmu)\s+me|selling|for sale|discount code|promo code|use code|vendor|supplier|sourc|telegram|whatsapp|wickr|venmo|cash ?app|zelle|https?://|www\.' then
    raise exception 'Comments can''t include sourcing, selling, links or contact details.';
  end if;
  return new;
end $$;
create trigger posts_filter before insert or update on public.posts for each row execute function public.reject_sourcing_post();
create trigger comments_filter before insert or update on public.comments for each row execute function public.reject_sourcing_comment();

create table if not exists public.follows (
  follower_id uuid default auth.uid() references public.profiles on delete cascade,
  followee_id uuid references public.profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (follower_id, followee_id)
);
alter table public.follows enable row level security;
create policy "own follows" on public.follows for all using (follower_id = auth.uid()) with check (follower_id = auth.uid());

create table if not exists public.blocks (
  blocker_id uuid default auth.uid() references public.profiles on delete cascade,
  blocked_id uuid references public.profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (blocker_id, blocked_id)
);
alter table public.blocks enable row level security;
create policy "own blocks" on public.blocks for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts on delete cascade,
  reporter_id uuid default auth.uid() references public.profiles on delete cascade,
  reason text not null,
  resolved boolean not null default false,
  created_at timestamptz default now(),
  unique (post_id, reporter_id)
);
alter table public.reports enable row level security;
create policy "own reports insert" on public.reports for insert with check (reporter_id = auth.uid());

-- Auto-hide a post after 3 reports until an admin reviews it
create or replace function public.on_report() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update posts set report_count = report_count + 1, hidden = (report_count + 1 >= 3) where id = new.post_id;
  return new;
end $$;
create trigger reports_count after insert on public.reports for each row execute function public.on_report();

-- Feed RPC -----------------------------------------------------------------
create or replace view public.comments_view with (security_invoker = true) as
  select c.id, c.post_id, c.body, c.created_at, p.id as author_id, p.name as author_name, p.handle as author_handle, p.color as author_color
  from comments c join profiles p on p.id = c.author_id
  where c.hidden = false
    and not exists (select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = c.author_id);

create or replace function public.feed(tab text, page_size int default 50)
returns table (
  id uuid, created_at timestamptz, caption text, photo_url text, weight_change_kg numeric, weeks int, streak int,
  compounds text[], milestone text, like_count bigint, comment_count bigint, liked_by_me boolean,
  author_id uuid, author_name text, author_handle text, author_color text
) language sql stable security invoker as $$
  select po.id, po.created_at, po.caption, po.photo_url, po.weight_change_kg, po.weeks, po.streak, po.compounds, po.milestone,
    (select count(*) from likes l where l.post_id = po.id),
    (select count(*) from comments c where c.post_id = po.id and c.hidden = false),
    exists (select 1 from likes l where l.post_id = po.id and l.user_id = auth.uid()),
    pr.id, pr.name, pr.handle, pr.color
  from posts po join profiles pr on pr.id = po.author_id
  where po.hidden = false and pr.banned = false
    and not exists (select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = po.author_id)
    and (tab <> 'following' or po.author_id = auth.uid() or exists (select 1 from follows f where f.follower_id = auth.uid() and f.followee_id = po.author_id))
    and (tab <> 'mine' or po.author_id = auth.uid())
  order by case when tab = 'trending'
    then ((select count(*) from likes l where l.post_id = po.id) + 2 * (select count(*) from comments c where c.post_id = po.id))
         / power(extract(epoch from (now() - po.created_at)) / 3600 + 2, 1.2)
    else extract(epoch from po.created_at) end desc
  limit page_size;
$$;

create or replace function public.toggle_like(p_post_id uuid) returns void language plpgsql security invoker as $$
begin
  if exists (select 1 from likes where post_id = p_post_id and user_id = auth.uid()) then
    delete from likes where post_id = p_post_id and user_id = auth.uid();
  else
    insert into likes (post_id) values (p_post_id);
  end if;
end $$;

-- Storage: create a public bucket named "post-photos" in the dashboard, then:
create policy "upload own photos" on storage.objects for insert to authenticated with check (bucket_id = 'post-photos');
create policy "read photos" on storage.objects for select using (bucket_id = 'post-photos');
