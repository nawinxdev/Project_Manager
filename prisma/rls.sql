-- Optional Supabase Row-Level Security hardening.
-- All application queries execute server-side through Next.js API routes via Prisma.
-- Enabling RLS with no anon/authenticated policies prevents unintended direct PostgREST access.

alter table public.projects enable row level security;
alter table public.learning_goals enable row level security;
alter table public.pending_tasks enable row level security;
