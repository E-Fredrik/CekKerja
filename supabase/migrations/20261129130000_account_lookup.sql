create function public.account_id_by_email(candidate text) returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(candidate) and email_confirmed_at is not null limit 1;
$$;

revoke all on function public.account_id_by_email(text) from public, anon, authenticated;
grant execute on function public.account_id_by_email(text) to service_role;
