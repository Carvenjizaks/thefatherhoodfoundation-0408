-- Apply this policy cleanup only after the companion server-side access changes
-- have been deployed and verified. It removes remaining broad policies; the public
-- events SELECT policy is intentionally retained for the public events page.

drop policy if exists "Allow all access to campaigns" on public.campaigns;

drop policy if exists "Anyone can register" on public.marriage_registrations;
drop policy if exists "Authenticated users can view registrations" on public.marriage_registrations;

drop policy if exists "Allow service insert" on public.mgm_email_logs;
drop policy if exists "Allow service select" on public.mgm_email_logs;

drop policy if exists "Allow public insert" on public.mgm_subscriptions;
drop policy if exists "Allow public select" on public.mgm_subscriptions;
drop policy if exists "Allow public update" on public.mgm_subscriptions;

drop policy if exists "Service role can manage page_settings" on public.page_settings;
drop policy if exists "Allow all" on public.profiles;
drop policy if exists "Allow all access to relay_tokens" on public.relay_tokens;

drop policy if exists "Allow inserts" on public.table_talk_referrals;
drop policy if exists "Allow select for admins" on public.table_talk_referrals;
drop policy if exists "Allow updates" on public.table_talk_referrals;
