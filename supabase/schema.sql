-- Run once on a fresh Supabase project as postgres.
begin;
create schema if not exists private;
create table private.omni_admins(user_id uuid primary key references auth.users on delete cascade);
revoke all on private.omni_admins from public, anon, authenticated;
alter table private.omni_admins enable row level security;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.omni_admins where user_id=auth.uid())
$$;

create table public.site_settings(
 id int primary key default 1 check(id=1),
 banner text not null default '' check(length(banner)<=180),
 maintenance boolean not null default false,
 disabled text[] not null default '{}' check(disabled <@ array['Cinema','Arcade','Community'])
);
insert into public.site_settings(banner) values ('Welcome to OmniHub! Explore games, cinema, blogs & tools — all in one place.');
alter table public.site_settings enable row level security;
revoke all on public.site_settings from public,anon,authenticated;
grant select on public.site_settings to anon,authenticated;
grant update(banner,maintenance,disabled) on public.site_settings to authenticated;
create policy settings_read on public.site_settings for select to anon,authenticated using(true);
create policy settings_admin on public.site_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create function public.feature_enabled(feature text) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select from public.site_settings where not maintenance and not (feature=any(disabled)))
$$;

create table public.games(
 id uuid primary key default gen_random_uuid(), title text not null check(length(trim(title)) between 1 and 100),
 category text not null check(length(trim(category)) between 1 and 50),
 art smallint not null default 0 check(art between 0 and 6),
 cover text check(length(cover)<=2048 and cover ~ '^https://[^[:space:]]+$'),
 url text not null check(url in ('snake','reaction','ttt') or length(url)<=4096 and url ~ '^https://[^[:space:]]+$'),
 created_at timestamptz not null default clock_timestamp()
);
create table public.movies(
 id uuid primary key default gen_random_uuid(),title text not null check(length(trim(title)) between 1 and 100),
 category text not null check(category in ('Movie','TV Series')),
 mood text not null check(mood in ('Action','Horror','Chill','Mind-Bending')),
 art smallint not null default 3 check(art between 0 and 6),
 cover text check(length(cover)<=2048 and cover ~ '^https://[^[:space:]]+$'),
 url text not null check(length(url)<=4096 and url ~ '^https://[^[:space:]]+$'),
 created_at timestamptz not null default clock_timestamp()
);
create table public.blogs(
 id uuid primary key default gen_random_uuid(),title text not null check(length(trim(title)) between 1 and 100),
 category text not null check(length(trim(category)) between 1 and 50),
 art smallint not null default 6 check(art between 0 and 6),
 cover text check(length(cover)<=2048 and cover ~ '^https://[^[:space:]]+$'),
 body text not null check(length(trim(body)) between 1 and 30000),
 status text not null default 'Official' check(status in ('Official','Community')),
 likes integer not null default 0 check(likes>=0),
 created_at timestamptz not null default clock_timestamp()
);
create table public.pending_blogs(
 id uuid primary key default gen_random_uuid(),author_id uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check(length(trim(title)) between 1 and 100),
 category text not null check(length(trim(category)) between 1 and 50),
 cover text check(length(cover)<=2048 and cover ~ '^https://[^[:space:]]+$'),
 body text not null check(length(trim(body)) between 1 and 30000),
 status text not null default 'Pending' check(status in ('Pending','Rejected')),
 created_at timestamptz not null default clock_timestamp()
);
create index submissions_author on public.pending_blogs(author_id);
create index submissions_queue on public.pending_blogs(status,created_at desc);
create index movies_filter on public.movies(mood,category);
create index blogs_feed on public.blogs(status,created_at desc);

do $block$
declare t text;
begin
 foreach t in array array['games','movies','blogs','pending_blogs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy content_admin on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',t);
 execute format('create index on public.%I(created_at desc,id)',t);
 end loop;
end $block$;
grant select on public.games,public.movies,public.blogs to anon;
create policy games_read on public.games for select to anon,authenticated using ((select public.feature_enabled('Arcade')));
create policy movies_read on public.movies for select to anon,authenticated using ((select public.feature_enabled('Cinema')));
create policy blogs_read on public.blogs for select to anon,authenticated using (
 (status='Official' and (select public.feature_enabled('Blogs'))) or (status='Community' and (select public.feature_enabled('Community'))));
revoke insert on public.pending_blogs from authenticated;
grant insert(title,category,body,cover) on public.pending_blogs to authenticated;
create policy submit_post on public.pending_blogs for insert to authenticated with check (
 author_id=(select auth.uid()) and status='Pending' and (select public.feature_enabled('Community')));
create function public.approve_blog(post_id uuid) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 with moved as (delete from public.pending_blogs where id=post_id returning *)
 insert into public.blogs(id,title,category,body,cover,status)
 select id,title,category,body,cover,'Community' from moved;
 if not found then raise exception 'Post already processed'; end if;
end $$;

create table public.watchlist(user_id uuid default auth.uid() references auth.users on delete cascade,
 movie_id uuid references public.movies on delete cascade, primary key(user_id,movie_id));
create table public.watch_history(user_id uuid default auth.uid() references auth.users on delete cascade,
 movie_id uuid references public.movies on delete cascade, watched_at timestamptz not null default now(), primary key(user_id,movie_id));
create table public.blog_likes(user_id uuid default auth.uid() references auth.users on delete cascade,
 blog_id uuid references public.blogs on delete cascade, primary key(user_id,blog_id));
create index liked_blog on public.blog_likes(blog_id);
create index saved_movie on public.watchlist(movie_id);
create index viewed_movie on public.watch_history(movie_id);
create index recent_movies on public.watch_history(user_id,watched_at desc);
do $block$
declare t text; target text;
begin
 foreach t in array array['watchlist','watch_history','blog_likes'] loop
 target:=case when t='blog_likes' then 'exists(select from public.blogs where id=blog_id)' else 'exists(select from public.movies where id=movie_id)' end;
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,delete on public.%I to authenticated',t);
 execute format('create policy owned on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()) and %s)',t,target);
 end loop;
end $block$;
grant update on public.watch_history to authenticated;
create function private.count_like() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then update public.blogs set likes=likes+1 where id=new.blog_id;
 else update public.blogs set likes=likes-1 where id=old.blog_id; end if;
 return null;
end $$;
create trigger like_changed after insert or delete on public.blog_likes for each row execute function private.count_like();

create table public.leaderboards(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 game_id uuid not null references public.games on delete cascade,
 score integer not null check(score between 0 and 600000),
 created_at timestamptz not null default now()
);
create index game_scores on public.leaderboards(game_id,score);
create index player_scores on public.leaderboards(user_id);
alter table public.leaderboards enable row level security;
revoke all on public.leaderboards from public,anon,authenticated;
grant select(game_id,score) on public.leaderboards to anon,authenticated;
grant insert(game_id,score),delete on public.leaderboards to authenticated;
create policy scores_read on public.leaderboards for select to anon,authenticated using ((select public.feature_enabled('Arcade')) or (select public.is_admin()));
create policy scores_add on public.leaderboards for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select from public.games where id=game_id and
 ((url='snake' and score<=253) or (url='ttt' and score in (0,1,3)) or (url='reaction' and score>0))));
create policy scores_delete on public.leaderboards for delete to authenticated using((select public.is_admin()));
create function public.top_scores() returns table(game_id uuid,points int[]) language sql stable security invoker set search_path='' as $$
 select g.id,array(select l.score from public.leaderboards l where l.game_id=g.id
 order by case when g.url='reaction' then l.score else -l.score end limit 10) from public.games g
$$;

create table public.daily_activity(day date primary key default (now() at time zone 'UTC')::date, opens bigint not null default 1);
alter table public.daily_activity enable row level security;
revoke all on public.daily_activity from public,anon,authenticated;
grant select on public.daily_activity to authenticated;
create policy analytics_admin on public.daily_activity for select to authenticated using ((select public.is_admin()));
create function public.record_open() returns void language sql security definer set search_path='' as $$
 insert into public.daily_activity default values on conflict(day) do update set opens=public.daily_activity.opens+1
$$;
revoke execute on function public.is_admin(),public.feature_enabled(text),public.record_open(),public.top_scores(),public.approve_blog(uuid),private.count_like() from public,anon,authenticated;
grant execute on function public.is_admin(),public.feature_enabled(text),public.record_open(),public.top_scores() to anon,authenticated;
grant execute on function public.approve_blog(uuid) to authenticated;
commit;
