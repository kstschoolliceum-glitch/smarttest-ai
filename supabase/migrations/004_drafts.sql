begin;
create table public.teacher_drafts(
 owner_id uuid primary key default auth.uid() references public.teachers on delete cascade,
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<500000),
 updated_at timestamptz not null default now()
);
alter table public.teacher_drafts enable row level security;
revoke all on public.teacher_drafts from public,anon,authenticated;
grant select,insert,update on public.teacher_drafts to authenticated;
create policy draft_owner on public.teacher_drafts for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
commit;
