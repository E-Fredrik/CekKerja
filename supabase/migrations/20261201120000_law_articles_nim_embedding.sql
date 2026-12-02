alter table public.law_articles add column embedding_nim extensions.vector(2048);

alter table public.law_articles alter column embedding drop not null;

create or replace function public.match_law_articles(query_embedding extensions.vector(768), match_count int default 1)
returns table (law text, article text, similarity double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.law, a.article, 1 - (a.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.law_articles a
  where a.embedding is not null
  order by a.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 5);
$$;

create function public.match_law_articles_nim(query_embedding extensions.vector(2048), match_count int default 1)
returns table (law text, article text, similarity double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.law, a.article, 1 - (a.embedding_nim operator(extensions.<=>) query_embedding) as similarity
  from public.law_articles a
  where a.embedding_nim is not null
  order by a.embedding_nim operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 5);
$$;

revoke all on function public.match_law_articles_nim(extensions.vector, int) from public;
grant execute on function public.match_law_articles_nim(extensions.vector, int) to anon, authenticated;
