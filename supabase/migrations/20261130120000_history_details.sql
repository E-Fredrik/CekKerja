alter table public.check_history add column detail jsonb check (
  detail is null or (jsonb_typeof(detail) = 'object' and octet_length(detail::text) <= 1048576)
);

grant insert (detail) on table public.check_history to authenticated;
