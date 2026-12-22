-- Launch limits (2026-12-22). Also in supabase/schema.sql.
-- 1. claim_render: paid reels are rendered before free ones, and the packs sold with "Priority rendering" first.
-- 2. charge_reel: a cap on how many free reels the WHOLE app gives away in a day, because each one costs real AI money.
-- Apply this BEFORE deploying the app code of the same date: the app now passes p_free_cap.

-- One job per claim, safe with any number of workers. A job that has waited half an hour goes to the front whatever
-- it paid, so a busy day can delay a free reel but never starve it.
create or replace function public.claim_render(p_worker text)
returns table (render_id uuid, project_id uuid, user_id uuid, charge_type text, watermark boolean, attempts integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with next as (
    select r.id from public.renders r
    left join public.profiles p on p.id = r.user_id
    where (r.status = 'queued' or (r.status = 'rendering' and r.claimed_at < now() - interval '8 minutes'))
      and r.attempts < 3
    order by
      case
        when r.created_at < now() - interval '30 minutes' then 0
        when r.charge_type = 'trial' then 3
        when p.plan in ('creator', 'agency') then 1
        else 2
      end,
      r.created_at
    for update of r skip locked
    limit 1
  )
  update public.renders r
     set status = 'rendering', progress = 0, claimed_by = p_worker, claimed_at = now(), attempts = r.attempts + 1, updated_at = now()
    from next where r.id = next.id
  returning r.id, r.project_id, r.user_id, r.charge_type, r.watermark, r.attempts;
end $$;
revoke all on function public.claim_render(text) from public, anon, authenticated;
grant execute on function public.claim_render(text) to service_role;

-- Takes one credit (or the one-time free trial) for generating a reel. Row lock on the profile: no double spend.
-- p_free_cap: free reels the whole app may give in one Dhaka day (null = no cap). Refunded ones do not count.
drop function if exists public.charge_reel(uuid, uuid);
create or replace function public.charge_reel(p_user_id uuid, p_project_id uuid, p_free_cap integer default null)
returns table (charge_type text, credits_left integer)
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles%rowtype;
  v_charge text;
  v_given integer;
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.projects where id = p_project_id and user_id = p_user_id) then
    raise exception 'PROJECT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.projects where id = p_project_id and charge is not null) then
    raise exception 'ALREADY_CHARGED' using errcode = 'P0001';
  end if;
  if v_profile.credits >= 1 then
    update public.profiles set credits = credits - 1 where id = p_user_id;
    v_charge := 'credit';
  elsif not v_profile.free_trial_used then
    if p_free_cap is not null then
      -- free reels are counted one at a time, so two people cannot both take the day's last one
      perform pg_advisory_xact_lock(hashtext('free-reels'));
      select coalesce(sum(case l.reason when 'trial' then 1 when 'trial_refund' then -1 else 0 end), 0) into v_given
        from public.credit_ledger l
       where l.reason in ('trial', 'trial_refund')
         and l.created_at >= date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka';
      if v_given >= p_free_cap then raise exception 'FREE_DAILY_LIMIT' using errcode = 'P0001'; end if;
    end if;
    update public.profiles set free_trial_used = true where id = p_user_id;
    v_charge := 'trial';
  else
    raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
  end if;
  update public.projects set charge = jsonb_build_object('type', v_charge, 'at', now()) where id = p_project_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, case when v_charge = 'credit' then -1 else 0 end, case when v_charge = 'credit' then 'reel' else 'trial' end, p_project_id);
  return query select v_charge, (select p.credits from public.profiles p where p.id = p_user_id);
end;
$$;
revoke all on function public.charge_reel(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.charge_reel(uuid, uuid, integer) to service_role;

-- the day's free reels are counted on every free charge
create index if not exists credit_ledger_trials on public.credit_ledger (created_at) where reason in ('trial', 'trial_refund');
