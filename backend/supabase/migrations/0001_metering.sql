-- Scan metering for the `scan` Edge Function.
-- Only the service role (used by the function) touches these tables: RLS is
-- enabled with no policies, so anon/authenticated clients have no access.

create table if not exists public.entitlements (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  plan        text not null default 'free' check (plan in ('free', 'pro')),
  scan_limit  integer,                    -- null = default for the plan
  updated_at  timestamptz not null default now()
);

create table if not exists public.scan_usage (
  client_scan_id uuid primary key,        -- idempotency key from the app
  user_id        uuid not null references auth.users (id) on delete cascade,
  status         text not null default 'reserved' check (status in ('reserved', 'succeeded')),
  model          text,
  input_tokens   integer,
  output_tokens  integer,
  created_at     timestamptz not null default now(),
  finished_at    timestamptz
);

create index if not exists scan_usage_user_idx on public.scan_usage (user_id);
create index if not exists scan_usage_created_idx on public.scan_usage (created_at);

alter table public.entitlements enable row level security;
alter table public.scan_usage enable row level security;

-- Atomically check quota and reserve a scan. Re-sending the same
-- client_scan_id returns replay = true and is never charged twice.
-- M1 counts lifetime scans; per-period Pro allowances arrive with subscriptions (M3).
create or replace function public.reserve_scan(p_user_id uuid, p_client_scan_id uuid, p_free_limit integer)
returns table (out_ok boolean, out_replay boolean, out_used integer, out_limit integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_limit integer;
  v_used  integer;
begin
  -- Serialize reservations per user so two parallel uploads can't both take the last scan.
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));

  select coalesce(ent.scan_limit, case when ent.plan = 'pro' then 300 else p_free_limit end)
    into v_limit
    from public.entitlements ent
   where ent.user_id = p_user_id;
  v_limit := coalesce(v_limit, p_free_limit);

  select count(*) into v_used from public.scan_usage su where su.user_id = p_user_id;

  select su.user_id into v_owner from public.scan_usage su where su.client_scan_id = p_client_scan_id;
  if v_owner is not null then
    if v_owner <> p_user_id then
      raise exception 'client_scan_id belongs to another user';
    end if;
    return query select true, true, v_used, v_limit;
    return;
  end if;

  if v_used >= v_limit then
    return query select false, false, v_used, v_limit;
    return;
  end if;

  insert into public.scan_usage (client_scan_id, user_id) values (p_client_scan_id, p_user_id);
  return query select true, false, v_used + 1, v_limit;
end;
$$;

revoke all on function public.reserve_scan(uuid, uuid, integer) from public, anon, authenticated;
