begin;
create table public.result_releases (
 assignment_id uuid not null, student_id uuid not null,
 released_at timestamptz not null default now(),
 primary key(assignment_id,student_id),
 foreign key(assignment_id,student_id) references public.attempts on delete cascade
);
create table public.grade_history (
 id bigint generated always as identity primary key,
 assignment_id uuid not null, student_id uuid not null, question_id text not null,
 old_points numeric(8,2), new_points numeric(8,2) not null, reason text not null,
 changed_at timestamptz not null default now(),
 foreign key(assignment_id,student_id) references public.attempts on delete cascade
);
alter table public.result_releases enable row level security;
alter table public.grade_history enable row level security;
revoke all on public.result_releases,public.grade_history from public,anon,authenticated;
grant select on public.result_releases,public.grade_history to authenticated;
create policy release_visibility on public.result_releases for select to authenticated using(student_id=auth.uid() or assignment_id in(select a.id from public.assignments a join public.classes c on a.class_id=c.id));
create policy history_teacher on public.grade_history for select to authenticated using(assignment_id in(select a.id from public.assignments a join public.classes c on a.class_id=c.id));
create policy published_marks on public.marks for select to authenticated using(student_id=auth.uid() and exists(select from public.result_releases r where r.assignment_id=marks.assignment_id and r.student_id=marks.student_id));
create function public.release_result(task uuid,learner uuid) returns void language plpgsql security definer set search_path='' as $$
declare count_needed integer;
begin
 select jsonb_array_length(a.questions) into strict count_needed from public.assignments a join public.classes c on c.id=a.class_id join public.attempts t on t.assignment_id=a.id where a.id=task and c.owner_id=auth.uid() and t.student_id=learner and t.submitted;
 if (select count(*) from public.marks where assignment_id=task and student_id=learner)<>count_needed then raise exception 'Сначала проверьте все ответы'; end if;
 insert into public.result_releases(assignment_id,student_id) values(task,learner) on conflict do nothing;
end $$;
create function public.record_mark_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.grade_history(assignment_id,student_id,question_id,old_points,new_points,reason) values(new.assignment_id,new.student_id,new.question_id,old.points,new.points,new.note);
 return new;
end $$;
create trigger mark_audit after update on public.marks for each row execute function public.record_mark_change();
revoke all on function public.release_result(uuid,uuid),public.record_mark_change() from public,anon,authenticated;
grant execute on function public.release_result(uuid,uuid) to authenticated;
commit;
