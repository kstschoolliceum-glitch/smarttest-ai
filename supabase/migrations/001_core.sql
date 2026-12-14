begin;
create table public.teachers (
  id uuid primary key references auth.users on delete cascade
);
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.teachers on delete cascade,
  name text not null check(length(trim(name)) between 1 and 120)
);
create table public.class_members (
  class_id uuid references public.classes on delete cascade,
  student_id uuid references auth.users on delete cascade,
  primary key(class_id,student_id)
);
-- Each publication is an immutable snapshot. Rubrics are stored separately.
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  title text not null check(length(trim(title)) between 1 and 200),
  questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions)>0)
);
create table public.rubrics (
  assignment_id uuid primary key references public.assignments on delete cascade,
  criteria text not null check(length(trim(criteria)) between 1 and 50000)
);
create table public.attempts (
  assignment_id uuid references public.assignments on delete cascade,
  student_id uuid default auth.uid() references auth.users on delete cascade,
  answers jsonb not null default '{}' check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=200000),
  submitted boolean not null default false,
  primary key(assignment_id,student_id)
);
alter table public.teachers enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.assignments enable row level security;
alter table public.rubrics enable row level security;
alter table public.attempts enable row level security;
revoke all on public.teachers,public.classes,public.class_members,public.assignments,public.rubrics,public.attempts from public,anon,authenticated;
grant select on public.teachers to authenticated;
grant select,insert on public.classes,public.class_members,public.assignments,public.rubrics,public.attempts to authenticated;
grant update(answers,submitted) on public.attempts to authenticated;
create policy teacher_self on public.teachers for select to authenticated using(id=auth.uid());
create policy own_classes on public.classes for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy manage_members on public.class_members for all to authenticated using(class_id in(select id from public.classes)) with check(class_id in(select id from public.classes));
create policy own_membership on public.class_members for select to authenticated using(student_id=auth.uid());
create policy publish on public.assignments for insert to authenticated with check(class_id in(select id from public.classes));
create policy assigned on public.assignments for select to authenticated using(class_id in(select id from public.classes) or class_id in(select class_id from public.class_members where student_id=auth.uid()));
create policy teacher_rubric on public.rubrics for all to authenticated using(assignment_id in(select a.id from public.assignments a join public.classes c on a.class_id=c.id)) with check(assignment_id in(select a.id from public.assignments a join public.classes c on a.class_id=c.id));
create policy read_attempt on public.attempts for select to authenticated using(student_id=auth.uid() or assignment_id in(select a.id from public.assignments a join public.classes c on a.class_id=c.id));
create policy begin_attempt on public.attempts for insert to authenticated with check(student_id=auth.uid() and assignment_id in(select a.id from public.assignments a join public.class_members m on a.class_id=m.class_id where m.student_id=auth.uid()));
create policy edit_draft on public.attempts for update to authenticated using(student_id=auth.uid() and not submitted) with check(student_id=auth.uid());
commit;
