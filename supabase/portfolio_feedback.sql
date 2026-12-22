-- Portfolio feedback: privacy, validation and database-side totals.
-- Run once in the Supabase SQL editor for the NeuralChat project.
-- Safe to re-run. Touches only public.portfolio_feedback.
--
-- After running:
--   * visitors (anon) can read likes, ratings and approved comments only;
--   * visitors can insert validated rows with approved = false only;
--   * visitors have no update, delete or approve path;
--   * likes / rating count / rating average come from portfolio_feedback_totals();
--   * existing comments are approved so they stay visible.
--
-- To approve a new comment, use the Supabase Table Editor or the service role:
--   update public.portfolio_feedback set approved = true where id = '<comment id>';

begin;

-- 1. Moderation column. New comments stay hidden until approved.
alter table public.portfolio_feedback
  add column if not exists approved boolean not null default false;

-- Keep comments that existed before this migration visible.
update public.portfolio_feedback
  set approved = true
  where kind = 'comment' and approved = false;

-- 2. Row level security and policy replacement.
alter table public.portfolio_feedback enable row level security;

drop policy if exists "public can submit portfolio feedback" on public.portfolio_feedback;
drop policy if exists "public can read non-inquiry feedback" on public.portfolio_feedback;

-- 3. Visitors can read likes, ratings and approved comments only.
--    Inquiries (and unapproved comments) never leave the database.
create policy "anon read public feedback"
  on public.portfolio_feedback
  for select
  to anon
  using (
    kind in ('like', 'rating')
    or (kind = 'comment' and approved = true)
  );

-- 4. Visitors can insert one validated row and can never set approved = true.
create policy "anon insert validated feedback"
  on public.portfolio_feedback
  for insert
  to anon
  with check (
    approved = false
    and (
      (
        kind = 'like'
        and rating is null
        and email is null
        and name is null
        and message is null
        and project_type is null
        and budget is null
      )
      or (
        kind = 'rating'
        and rating between 1 and 5
        and email is null
        and name is null
        and message is null
        and project_type is null
        and budget is null
      )
      or (
        kind = 'comment'
        and rating is null
        and email is null
        and project_type is null
        and budget is null
        and message is not null
        and char_length(message) <= 500
        and char_length(btrim(message)) between 1 and 500
        and (name is null or char_length(name) <= 60)
      )
      or (
        kind = 'inquiry'
        and rating is null
        and name is not null
        and char_length(btrim(name)) between 2 and 80
        and email is not null
        and char_length(email) <= 140
        and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
        and message is not null
        and char_length(message) <= 2000
        and char_length(btrim(message)) between 10 and 2000
        and (project_type is null or char_length(project_type) <= 100)
        and (budget is null or char_length(budget) <= 120)
      )
    )
  );

-- 5. No update, delete, truncate or approve privileges for visitors.
--    There are deliberately no UPDATE or DELETE policies for anon.
revoke all on public.portfolio_feedback from anon;
grant select, insert on public.portfolio_feedback to anon;
revoke update, delete, truncate on public.portfolio_feedback from authenticated;

-- Helpful index for approved comment reads and totals.
create index if not exists portfolio_feedback_kind_approved_created_at_idx
  on public.portfolio_feedback (kind, approved, created_at desc);

-- 6. Database-side totals. Aggregates only likes and ratings; no row data is
--    exposed. SECURITY DEFINER lets the aggregate see all likes/ratings rows;
--    the result is only three numbers.
create or replace function public.portfolio_feedback_totals()
returns table (likes bigint, rating_count bigint, rating_avg numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*) filter (where kind = 'like')::bigint as likes,
    count(*) filter (where kind = 'rating' and rating is not null)::bigint as rating_count,
    coalesce(round(avg(rating) filter (where kind = 'rating' and rating is not null), 2), 0)::numeric as rating_avg
  from public.portfolio_feedback
  where kind in ('like', 'rating');
$$;

revoke all on function public.portfolio_feedback_totals() from public;
grant execute on function public.portfolio_feedback_totals() to anon;

commit;

-- Make the new function visible to PostgREST immediately.
notify pgrst, 'reload schema';
