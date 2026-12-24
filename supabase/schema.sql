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
-- OmniHub admin upgrade v2. Run once on an existing v1 project as postgres.
begin;
alter table public.site_settings
 add column banner_enabled boolean not null default true,
 add column banner_link text check(length(banner_link)<=2048 and banner_link ~ '^https://[^[:space:]]+$');
grant update(banner_enabled,banner_link) on public.site_settings to authenticated;
alter table public.movies
 add column overview text check(length(overview)<=8000),
 add column backdrop text check(length(backdrop)<=2048 and backdrop ~ '^https://[^[:space:]]+$'),
 add column year integer check(year between 1800 and 3000),
 add column rating numeric(4,2) check(rating between 0 and 10),
 add column tmdb_id integer check(tmdb_id>0);
alter table public.pending_blogs add column reason text check(length(reason)<=500);

-- Restrictive publication gates also apply to joins, likes and game scores.
do $$
declare t text;
begin
 foreach t in array array['games','movies','blogs'] loop
 execute format('alter table public.%I add column publish_at timestamptz',t);
 execute format('create index on public.%I(publish_at) where publish_at is not null',t);
 execute format('create policy released on public.%I as restrictive for select to authenticated,anon
 using (publish_at is null or publish_at<=now() or (select public.is_admin()))',t);
 end loop;
end $$;
alter policy scores_read on public.leaderboards using (exists(select from public.games where id=game_id));

create table public.embed_providers(
 id uuid primary key default gen_random_uuid(),
 name text not null unique check(length(trim(name)) between 1 and 60),
 template text not null check(length(template)<=1800 and template ~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?/[^{}[:space:]]*[{]id[}][^{}[:space:]]*$')
);
create table public.member_suspensions(
 user_id uuid primary key references auth.users on delete cascade,
 created_at timestamptz not null default now()
);
create table public.link_reports(
 id uuid primary key default gen_random_uuid(),
 reporter uuid not null default auth.uid() references auth.users on delete cascade,
 movie_id uuid references public.movies on delete cascade,
 game_id uuid references public.games on delete cascade,
 status text not null default 'Reported' check(status in ('Reported','Fixed','Working')),
 created_at timestamptz not null default clock_timestamp(),
 check(num_nonnulls(movie_id,game_id)=1)
);
create unique index one_open_report on public.link_reports(reporter,coalesce(movie_id,game_id)) where status='Reported';
create index on public.link_reports(movie_id,status);
create index on public.link_reports(game_id,status);
create table public.item_opens(
 day date not null default (now() at time zone 'UTC')::date,
 kind text not null, item_id uuid not null, opens bigint not null default 1,
 primary key(day,kind,item_id)
);
create table public.admin_audit(
 id uuid primary key default gen_random_uuid(),
 occurred_at timestamptz not null default clock_timestamp(),
 actor uuid not null, action text not null, entity text not null, target text not null, label text
);
create index on public.admin_audit(occurred_at desc);
do $$
declare t text;
begin
 foreach t in array array['embed_providers','member_suspensions','link_reports','item_opens','admin_audit'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy admin_access on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',t);
 end loop;
end $$;
grant insert,update,delete on public.embed_providers to authenticated;
grant insert(user_id),delete on public.member_suspensions to authenticated;
grant insert(movie_id,game_id),update(status) on public.link_reports to authenticated;

-- Templates stay private. Materialize resolved URLs even for older clients.
create function private.resolve_embed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.provider_id is not null then
  if not public.is_admin() then raise exception 'Admin required'; end if;
  select replace(template,'{id}',new.external_id) into strict new.url from public.embed_providers where id=new.provider_id for share;
 end if;
 return new;
end $$;
create function private.refresh_embeds() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.games set url=replace(new.template,'{id}',external_id) where provider_id=new.id;
 update public.movies set url=replace(new.template,'{id}',external_id) where provider_id=new.id;
 return new;
end $$;
create trigger refresh_links after update of template on public.embed_providers for each row execute function private.refresh_embeds();
do $$
declare t text;
begin
 foreach t in array array['movies','games'] loop
 execute format('alter table public.%I add column provider_id uuid references public.embed_providers on delete restrict,
 add column external_id text, add check((provider_id is null and external_id is null) or (provider_id is not null and external_id is not null and external_id ~ ''^[A-Za-z0-9_.:-]{1,150}$'' and external_id not in (''.'',''..'')))',t);
 execute format('create index on public.%I(provider_id)',t);
 execute format('create trigger resolve_embed before insert or update on public.%I for each row execute function private.resolve_embed()',t);
 end loop;
end $$;

create function public.can_participate() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (public.is_admin() or not exists(select from public.member_suspensions where user_id=auth.uid()))
$$;
do $$
declare t text;
begin
 foreach t in array array['pending_blogs','blog_likes','leaderboards','link_reports'] loop
 execute format('create policy active_member on public.%I as restrictive for insert to authenticated with check((select public.can_participate()))',t);
 end loop;
end $$;
create policy report_visible_embed on public.link_reports for insert to authenticated with check (
 reporter=(select auth.uid()) and status='Reported' and
 (exists(select from public.movies where id=movie_id) or exists(select from public.games where id=game_id and url like 'https://%'))
);
create function private.guard_admin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from private.omni_admins where user_id=new.user_id) then raise exception 'Cannot suspend an administrator'; end if;
 return new;
end $$;
create trigger guard_admin before insert on public.member_suspensions for each row execute function private.guard_admin();
-- Return counts only. No email, auth metadata or private viewing/saving records.
create function public.admin_members() returns table(user_id uuid, suspended boolean, submissions bigint, scores bigint, reports bigint)
 language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 return query select u.id, exists(select from public.member_suspensions s where s.user_id=u.id),
 (select count(*) from public.pending_blogs p where p.author_id=u.id),
 (select count(*) from public.leaderboards l where l.user_id=u.id),
 (select count(*) from public.link_reports r where r.reporter=u.id)
 from auth.users u where not exists(select from private.omni_admins a where a.user_id=u.id) order by u.id;
end $$;

-- The legacy no-argument record_open remains available for tools and old clients.
create function public.record_item_open(content_id uuid, section text) returns void
 language plpgsql security definer set search_path='' as $$
begin
 if not (
 (section='Cinema' and public.feature_enabled('Cinema') and exists(select from public.movies where id=content_id and (publish_at is null or publish_at<=now()))) or
 (section='Arcade' and public.feature_enabled('Arcade') and exists(select from public.games where id=content_id and (publish_at is null or publish_at<=now()))) or
 (section='Blogs' and exists(select from public.blogs where id=content_id and (publish_at is null or publish_at<=now()) and public.feature_enabled(case when status='Community' then 'Community' else 'Blogs' end)))
 ) or section is null then return; end if;
 perform public.record_open();
 insert into public.item_opens(kind,item_id) values(section,content_id)
 on conflict(day,kind,item_id) do update set opens=public.item_opens.opens+1;
end $$;

-- One atomic review. Existing approve_blog still performs the role check and move.
create function public.review_blog(post_id uuid, edited_title text, edited_category text, edited_body text, edited_cover text, approve boolean, note text)
 returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 update public.pending_blogs set title=edited_title,category=edited_category,body=edited_body,cover=nullif(edited_cover,''),
 status=case when approve then 'Pending' else 'Rejected' end,reason=case when not approve then nullif(note,'') end where id=post_id;
 if not found then raise exception 'Submission already processed'; end if;
 if approve then perform public.approve_blog(post_id); end if;
end $$;

create function private.log_admin() returns trigger language plpgsql security definer set search_path='' as $$
declare
 row_data jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 event_name text:=tg_op;
begin
 if not public.is_admin() then return null; end if;
 if tg_op='UPDATE' and (to_jsonb(old)-'likes')=(row_data-'likes') then return null; end if;
 if tg_table_name='blogs' and tg_op='INSERT' and row_data->>'status'='Community' then event_name:='APPROVE';
 elsif tg_table_name='pending_blogs' and tg_op='UPDATE' and row_data->>'status'='Rejected' then event_name:='REJECT';
 elsif tg_table_name='member_suspensions' then event_name:=case when tg_op='INSERT' then 'SUSPEND' else 'RESTORE' end;
 end if;
 insert into public.admin_audit(actor,action,entity,target,label)
 values(auth.uid(),event_name,tg_table_name,coalesce(row_data->>'id',row_data->>'user_id'),coalesce(row_data->>'title',row_data->>'name',row_data->>'status'));
 return null;
end $$;
do $$
declare t text;
begin
 foreach t in array array['movies','games','blogs','pending_blogs','site_settings','embed_providers','member_suspensions','link_reports'] loop
 execute format('create trigger record_change after insert or update or delete on public.%I for each row execute function private.log_admin()',t);
 end loop;
end $$;
revoke execute on function private.log_admin(),private.guard_admin(),private.resolve_embed(),private.refresh_embeds(),public.can_participate(),public.admin_members(),public.record_item_open(uuid,text),public.review_blog(uuid,text,text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.can_participate(),public.admin_members(),public.review_blog(uuid,text,text,text,text,boolean,text) to authenticated;
grant execute on function public.record_item_open(uuid,text) to anon,authenticated;
-- Poll a small, RLS-filtered release watermark alongside settings. No future timestamps leave the server.
create function public.site_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select to_jsonb(s) || jsonb_build_object('released', greatest(
  (select max(publish_at) from public.movies where publish_at<=now()),
  (select max(publish_at) from public.games where publish_at<=now()),
  (select max(publish_at) from public.blogs where publish_at<=now())
 )) from public.site_settings s where s.id=1
$$;
revoke execute on function public.site_snapshot() from public,anon,authenticated;
grant execute on function public.site_snapshot() to anon,authenticated;
commit;
