-- ============================================================
-- 1. Create all tables first
-- ============================================================

-- Profiles table (synced from auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  created_at timestamptz default now() not null
);

-- Leagues table
create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  creator_id uuid references public.profiles(id) not null,
  max_players int not null default 4 check (max_players between 2 and 16),
  draft_status text not null default 'pre_draft' check (draft_status in ('pre_draft', 'in_progress', 'complete')),
  draft_start_time timestamptz,
  created_at timestamptz default now() not null
);

-- League members table
create table public.league_members (
  id uuid primary key default gen_random_uuid(),
  league_id uuid references public.leagues(id) on delete cascade not null,
  user_id uuid references public.profiles(id) not null,
  team_name text,
  draft_position int,
  created_at timestamptz default now() not null,
  unique (league_id, user_id)
);

-- Teams table
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  seed int not null check (seed between 1 and 16),
  region text not null check (region in ('East', 'West', 'South', 'Midwest')),
  tournament_year int not null default 2025,
  is_play_in boolean not null default false,
  created_at timestamptz default now() not null
);

-- Draft picks table
create table public.draft_picks (
  id uuid primary key default gen_random_uuid(),
  league_id uuid references public.leagues(id) on delete cascade not null,
  user_id uuid references public.profiles(id) not null,
  team_id uuid references public.teams(id) not null,
  pick_number int not null,
  round int not null,
  was_auto_pick boolean not null default false,
  created_at timestamptz default now() not null,
  unique (league_id, pick_number),
  unique (league_id, team_id)
);

-- Draft state table (one row per league)
create table public.draft_state (
  league_id uuid primary key references public.leagues(id) on delete cascade,
  current_pick_number int not null default 1,
  current_picker_id uuid references public.profiles(id),
  pick_deadline timestamptz,
  is_paused boolean not null default false,
  time_remaining_seconds int,
  created_at timestamptz default now() not null
);

-- ============================================================
-- 2. Enable RLS on all tables
-- ============================================================

alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.teams enable row level security;
alter table public.draft_picks enable row level security;
alter table public.draft_state enable row level security;

-- ============================================================
-- 3. Helper function for RLS (avoids infinite recursion on league_members)
-- ============================================================

-- Security definer function bypasses RLS, so policies on league_members
-- can check membership without triggering the league_members SELECT policy.
create or replace function public.is_league_member(
  p_league_id uuid,
  p_user_id uuid
) returns boolean as $$
  select exists (
    select 1 from public.league_members
    where league_id = p_league_id
    and user_id = p_user_id
  );
$$ language sql security definer stable;

-- ============================================================
-- 4. RLS policies (all tables exist now, safe to cross-reference)
-- ============================================================

-- Profiles
create policy "Users can view all profiles"
  on public.profiles for select
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Leagues: any authenticated user can read (league data isn't sensitive;
-- the invite code controls who can join)
create policy "Authenticated users can view leagues"
  on public.leagues for select
  using (auth.uid() is not null);

create policy "Authenticated users can create leagues"
  on public.leagues for insert
  with check (auth.uid() = creator_id);

create policy "Creator can update league"
  on public.leagues for update
  using (auth.uid() = creator_id);

-- League members: allow viewing all members in leagues you belong to.
-- Uses a security definer function to avoid infinite recursion from self-referencing RLS.
create policy "Members can view league members"
  on public.league_members for select
  using (public.is_league_member(league_id, auth.uid()));

create policy "Authenticated users can join leagues"
  on public.league_members for insert
  with check (auth.uid() = user_id);

-- Users can update their own membership (e.g. team name)
create policy "Users can update own membership"
  on public.league_members for update
  using (auth.uid() = user_id);

-- League creator can update any member (for draft order randomization)
create policy "Creator can update league members"
  on public.league_members for update
  using (
    exists (
      select 1 from public.leagues
      where leagues.id = league_members.league_id
      and leagues.creator_id = auth.uid()
    )
  );

-- Teams
create policy "Anyone can view teams"
  on public.teams for select
  using (true);

-- Draft picks
create policy "Members can view draft picks"
  on public.draft_picks for select
  using (public.is_league_member(league_id, auth.uid()));

create policy "Members can insert draft picks"
  on public.draft_picks for insert
  with check (public.is_league_member(league_id, auth.uid()));

-- Draft state
create policy "Members can view draft state"
  on public.draft_state for select
  using (public.is_league_member(league_id, auth.uid()));

create policy "Creator can insert draft state"
  on public.draft_state for insert
  with check (
    exists (
      select 1 from public.leagues
      where leagues.id = draft_state.league_id
      and leagues.creator_id = auth.uid()
    )
  );

create policy "Members can update draft state"
  on public.draft_state for update
  using (public.is_league_member(league_id, auth.uid()));

-- ============================================================
-- 5. Triggers and functions
-- ============================================================

-- Auto-create profile on user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Snake draft position calculation
create or replace function public.get_snake_position(
  pick_num int,
  num_players int
) returns int as $$
declare
  round_num int;
  pos_in_round int;
begin
  round_num := ((pick_num - 1) / num_players);  -- 0-indexed round
  pos_in_round := ((pick_num - 1) % num_players) + 1;  -- 1-indexed position in round

  -- Even rounds (0, 2, 4...) go forward, odd rounds go backward
  if round_num % 2 = 0 then
    return pos_in_round;
  else
    return num_players - pos_in_round + 1;
  end if;
end;
$$ language plpgsql immutable;

-- Make a draft pick (with locking to prevent races)
create or replace function public.make_draft_pick(
  p_league_id uuid,
  p_team_id uuid,
  p_is_auto boolean default false
) returns json as $$
declare
  v_state public.draft_state;
  v_league public.leagues;
  v_num_players int;
  v_total_teams int;
  v_pick_number int;
  v_round int;
  v_next_pick int;
  v_next_position int;
  v_next_picker_id uuid;
  v_picker_id uuid;
begin
  -- Lock the draft state row
  select * into v_state
  from public.draft_state
  where league_id = p_league_id
  for update;

  if not found then
    raise exception 'Draft not started';
  end if;

  -- Get league info
  select * into v_league
  from public.leagues
  where id = p_league_id;

  if v_league.draft_status != 'in_progress' then
    raise exception 'Draft is not in progress';
  end if;

  -- Verify it's the correct picker, auto-pick, or league creator
  if not p_is_auto
    and v_state.current_picker_id != auth.uid()
    and v_league.creator_id != auth.uid()
  then
    raise exception 'Not your turn to pick';
  end if;

  v_picker_id := v_state.current_picker_id;

  -- Check team not already picked
  if exists (
    select 1 from public.draft_picks
    where league_id = p_league_id and team_id = p_team_id
  ) then
    raise exception 'Team already picked';
  end if;

  -- Get counts
  select count(*) into v_num_players
  from public.league_members
  where league_id = p_league_id;

  select count(*) into v_total_teams
  from public.teams
  where tournament_year = 2025;

  v_pick_number := v_state.current_pick_number;
  v_round := ((v_pick_number - 1) / v_num_players) + 1;

  -- Insert the pick
  insert into public.draft_picks (league_id, user_id, team_id, pick_number, round, was_auto_pick)
  values (p_league_id, v_picker_id, p_team_id, v_pick_number, v_round, p_is_auto);

  -- Check if draft is complete
  v_next_pick := v_pick_number + 1;
  if v_next_pick > v_total_teams then
    -- Draft complete
    update public.leagues
    set draft_status = 'complete'
    where id = p_league_id;

    update public.draft_state
    set current_pick_number = v_next_pick,
        current_picker_id = null,
        pick_deadline = null
    where league_id = p_league_id;

    return json_build_object('status', 'complete', 'pick_number', v_pick_number);
  end if;

  -- Calculate next picker
  v_next_position := public.get_snake_position(v_next_pick, v_num_players);

  select user_id into v_next_picker_id
  from public.league_members
  where league_id = p_league_id
  and draft_position = v_next_position;

  -- Update draft state
  update public.draft_state
  set current_pick_number = v_next_pick,
      current_picker_id = v_next_picker_id,
      pick_deadline = now() + interval '3 minutes'
  where league_id = p_league_id;

  return json_build_object(
    'status', 'picked',
    'pick_number', v_pick_number,
    'next_pick', v_next_pick,
    'next_picker_id', v_next_picker_id
  );
end;
$$ language plpgsql security definer;

-- Auto-pick on timeout (picks highest seed available)
create or replace function public.auto_pick_on_timeout(
  p_league_id uuid
) returns json as $$
declare
  v_state public.draft_state;
  v_team_id uuid;
begin
  -- Lock and check deadline
  select * into v_state
  from public.draft_state
  where league_id = p_league_id
  for update;

  if not found then
    raise exception 'Draft not started';
  end if;

  -- Only auto-pick if deadline has passed
  if v_state.pick_deadline > now() then
    raise exception 'Pick deadline has not passed';
  end if;

  -- If no current picker, draft might be complete
  if v_state.current_picker_id is null then
    return json_build_object('status', 'complete');
  end if;

  -- Pick highest seed available (lowest seed number = best)
  select t.id into v_team_id
  from public.teams t
  where t.tournament_year = 2025
  and not exists (
    select 1 from public.draft_picks dp
    where dp.league_id = p_league_id
    and dp.team_id = t.id
  )
  order by t.seed asc, random()
  limit 1;

  if v_team_id is null then
    raise exception 'No teams available';
  end if;

  return public.make_draft_pick(p_league_id, v_team_id, true);
end;
$$ language plpgsql security definer;

-- Function: Pause draft timer (creator only)
create or replace function public.pause_draft(p_league_id uuid)
returns json as $$
declare
  v_state public.draft_state;
  v_league public.leagues;
  v_remaining int;
begin
  select * into v_league from public.leagues where id = p_league_id;
  if v_league.creator_id != auth.uid() then
    raise exception 'Only the league creator can pause the draft';
  end if;

  select * into v_state
  from public.draft_state
  where league_id = p_league_id
  for update;

  if not found then
    raise exception 'Draft not started';
  end if;

  if v_state.is_paused then
    return json_build_object('status', 'already_paused');
  end if;

  v_remaining := greatest(0, extract(epoch from (v_state.pick_deadline - now()))::int);

  update public.draft_state
  set is_paused = true,
      time_remaining_seconds = v_remaining,
      pick_deadline = null
  where league_id = p_league_id;

  return json_build_object('status', 'paused', 'time_remaining_seconds', v_remaining);
end;
$$ language plpgsql security definer;

-- Function: Resume draft timer (creator only)
create or replace function public.resume_draft(p_league_id uuid)
returns json as $$
declare
  v_state public.draft_state;
  v_league public.leagues;
begin
  select * into v_league from public.leagues where id = p_league_id;
  if v_league.creator_id != auth.uid() then
    raise exception 'Only the league creator can resume the draft';
  end if;

  select * into v_state
  from public.draft_state
  where league_id = p_league_id
  for update;

  if not found then
    raise exception 'Draft not started';
  end if;

  if not v_state.is_paused then
    return json_build_object('status', 'not_paused');
  end if;

  update public.draft_state
  set is_paused = false,
      pick_deadline = now() + (coalesce(v_state.time_remaining_seconds, 180) || ' seconds')::interval,
      time_remaining_seconds = null
  where league_id = p_league_id;

  return json_build_object('status', 'resumed');
end;
$$ language plpgsql security definer;

-- Function: Edit a draft pick after draft is complete (creator only, swap team)
create or replace function public.edit_draft_pick(
  p_league_id uuid,
  p_pick_id uuid,
  p_new_team_id uuid
) returns json as $$
declare
  v_league public.leagues;
  v_pick public.draft_picks;
  v_conflicting_pick public.draft_picks;
begin
  select * into v_league from public.leagues where id = p_league_id;
  if v_league.creator_id != auth.uid() then
    raise exception 'Only the league creator can edit picks';
  end if;
  if v_league.draft_status != 'complete' then
    raise exception 'Can only edit picks after draft is complete';
  end if;

  select * into v_pick
  from public.draft_picks
  where id = p_pick_id and league_id = p_league_id
  for update;

  if not found then
    raise exception 'Pick not found';
  end if;

  -- Check if the new team is already picked by someone else
  select * into v_conflicting_pick
  from public.draft_picks
  where league_id = p_league_id
    and team_id = p_new_team_id
    and id != p_pick_id
  for update;

  if found then
    -- Swap: give the other person the old team
    update public.draft_picks
    set team_id = v_pick.team_id
    where id = v_conflicting_pick.id;
  end if;

  -- Update the target pick
  update public.draft_picks
  set team_id = p_new_team_id
  where id = p_pick_id;

  return json_build_object(
    'status', 'updated',
    'swapped', found,
    'pick_id', p_pick_id
  );
end;
$$ language plpgsql security definer;

-- ============================================================
-- 6. Enable realtime for draft tables
-- ============================================================

alter publication supabase_realtime add table public.draft_picks;
alter publication supabase_realtime add table public.draft_state;
alter publication supabase_realtime add table public.leagues;
