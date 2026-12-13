-- HeatSafe initial schema. Apply with Supabase CLI after reviewing policies.
create extension if not exists pgcrypto;

create type public.work_type as enum ('construction','agriculture','delivery','sanitation','other');
create type public.risk_band as enum ('routine','elevated','high','critical');
create type public.action_status as enum ('open','in_progress','completed','waived');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  display_name text not null,
  role text not null check (role in ('worker','supervisor','safety_admin')),
  preferred_language text not null default 'te' check (preferred_language in ('te','hi','en')),
  created_at timestamptz not null default now()
);

create table public.worksites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  district text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  work_type public.work_type not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.site_memberships (
  worksite_id uuid not null references public.worksites(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (worksite_id, profile_id)
);

create table public.environmental_observations (
  id uuid primary key default gen_random_uuid(),
  worksite_id uuid not null references public.worksites(id) on delete cascade,
  observed_at timestamptz not null,
  source text not null check (source in ('forecast','sensor','manual')),
  temperature_c numeric(5,2),
  relative_humidity numeric(5,2),
  wind_speed_ms numeric(5,2),
  solar_exposure text check (solar_exposure in ('shade','mixed','direct_sun')),
  wbgt_c numeric(5,2),
  instrument_metadata jsonb not null default '{}'::jsonb,
  quality_flag text not null default 'unverified',
  created_at timestamptz not null default now()
);

create table public.heat_alerts (
  id uuid primary key default gen_random_uuid(),
  worksite_id uuid not null references public.worksites(id) on delete cascade,
  observation_id uuid references public.environmental_observations(id) on delete set null,
  score smallint not null check (score between 0 and 100),
  band public.risk_band not null,
  model_version text not null,
  headline text not null,
  issued_at timestamptz not null default now(),
  acknowledged_by uuid references public.profiles(id) on delete set null,
  acknowledged_at timestamptz
);

create table public.protective_actions (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.heat_alerts(id) on delete cascade,
  title text not null,
  status public.action_status not null default 'open',
  completed_by uuid references public.profiles(id) on delete set null,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table public.shift_plans (
  id uuid primary key default gen_random_uuid(),
  worksite_id uuid not null references public.worksites(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  workload text not null check (workload in ('light','moderate','heavy')),
  solar_exposure text not null check (solar_exposure in ('shade','mixed','direct_sun')),
  status text not null default 'planned' check (status in ('planned','review','modified','cancelled')),
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.heat_alerts(id) on delete cascade,
  channel text not null check (channel in ('push','sms','email')),
  recipient_scope text not null check (recipient_scope in ('worker_group','supervisor','safety_admin')),
  delivery_status text not null default 'queued' check (delivery_status in ('queued','sent','failed','suppressed')),
  provider_reference text,
  created_at timestamptz not null default now()
);

create index worksites_org_idx on public.worksites(organization_id);
create index observations_site_time_idx on public.environmental_observations(worksite_id, observed_at desc);
create index alerts_site_time_idx on public.heat_alerts(worksite_id, issued_at desc);
create index actions_alert_idx on public.protective_actions(alert_id, status);
create index shift_plans_site_time_idx on public.shift_plans(worksite_id, starts_at);
create index notification_events_alert_idx on public.notification_events(alert_id, created_at desc);

-- RLS is enabled on every tenant-bearing table. Policies below intentionally
-- scope rows to the signed-in user's organization or explicit site membership.
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.worksites enable row level security;
alter table public.site_memberships enable row level security;
alter table public.environmental_observations enable row level security;
alter table public.heat_alerts enable row level security;
alter table public.protective_actions enable row level security;
alter table public.shift_plans enable row level security;
alter table public.notification_events enable row level security;

create policy "profiles can read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());

-- Do not grant table-wide profile updates: users must never be able to
-- promote themselves or move their profile to a different organisation.
revoke update on table public.profiles from anon, authenticated;
grant update (display_name, preferred_language) on table public.profiles to authenticated;

create policy "profiles can update own preferences" on public.profiles
  for update to authenticated using (id = auth.uid())
  with check (id = auth.uid());

create policy "organization members can read organization" on public.organizations
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.organization_id = organizations.id)
  );

create policy "organization members can read worksites" on public.worksites
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.organization_id = worksites.organization_id)
  );

create policy "members can read site memberships" on public.site_memberships
  for select to authenticated using (
    profile_id = auth.uid() or exists (
      select 1 from public.profiles p join public.worksites w on w.organization_id = p.organization_id
      where p.id = auth.uid() and w.id = site_memberships.worksite_id
    )
  );

create policy "organization members can read observations" on public.environmental_observations
  for select to authenticated using (
    exists (select 1 from public.worksites w join public.profiles p on p.organization_id = w.organization_id
      where w.id = environmental_observations.worksite_id and p.id = auth.uid())
  );

create policy "organization members can read alerts" on public.heat_alerts
  for select to authenticated using (
    exists (select 1 from public.worksites w join public.profiles p on p.organization_id = w.organization_id
      where w.id = heat_alerts.worksite_id and p.id = auth.uid())
  );

create policy "organization members can read protective actions" on public.protective_actions
  for select to authenticated using (
    exists (
      select 1 from public.heat_alerts a
      join public.worksites w on w.id = a.worksite_id
      join public.profiles p on p.organization_id = w.organization_id
      where a.id = protective_actions.alert_id and p.id = auth.uid()
    )
  );

create policy "organization members can read shift plans" on public.shift_plans
  for select to authenticated using (
    exists (select 1 from public.worksites w join public.profiles p on p.organization_id = w.organization_id
      where w.id = shift_plans.worksite_id and p.id = auth.uid())
  );

create policy "organization members can read notification events" on public.notification_events
  for select to authenticated using (
    exists (select 1 from public.heat_alerts a join public.worksites w on w.id = a.worksite_id
      join public.profiles p on p.organization_id = w.organization_id
      where a.id = notification_events.alert_id and p.id = auth.uid())
  );

-- Writes are deliberately not opened to all authenticated users. Add narrowly
-- scoped RPCs or server-side functions after role/permission review.
