begin;
alter table public.classes add column invite_code uuid unique not null default gen_random_uuid();
create function public.join_class(code uuid) returns void language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 select id into strict target from public.classes where invite_code=code;
 insert into public.class_members values(target,auth.uid()) on conflict do nothing;
end $$;

create table public.marks(
 assignment_id uuid not null, student_id uuid not null, question_id text not null,
 points numeric(8,2) not null check(points>=0), note text not null,
 primary key(assignment_id,student_id,question_id),
 foreign key(assignment_id,student_id) references public.attempts on delete cascade
);
alter table public.marks enable row level security;
revoke all on public.marks from public,anon,authenticated;
grant select on public.marks to authenticated;
create policy teacher_marks on public.marks for select to authenticated using(assignment_id in(select a.id from public.assignments a join public.classes c on c.id=a.class_id));
-- Publishing, submitting and marking are transactional entry points.
revoke insert on public.assignments,public.rubrics,public.attempts from authenticated;
revoke update(answers,submitted) on public.attempts from authenticated;
create function public.publish_test(classroom uuid, caption text, items jsonb, criteria jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare item jsonb; result uuid; qid text;
begin
 if not exists(select from public.classes where id=classroom and owner_id=auth.uid()) then raise exception 'Нет доступа к классу'; end if;
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 100 or jsonb_typeof(criteria) is distinct from 'object' then raise exception 'Проверьте задания'; end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(items) x)<>jsonb_array_length(items) then raise exception 'Повтор идентификатора'; end if;
 for item in select * from jsonb_array_elements(items) loop
 qid:=item->>'id';
 if qid is null or item->>'kind' is null or item->>'kind' not in ('choice','open') or coalesce(length(trim(item->>'prompt')),0)=0 or coalesce((item->>'max')::numeric,0) not between 0.01 and 100 or round((item->>'max')::numeric,2)<>(item->>'max')::numeric or coalesce(length(trim(criteria->>qid)),0)=0 then raise exception 'Проверьте вопрос и критерий'; end if;
 if item->>'kind'='choice' and (jsonb_typeof(item->'options') is distinct from 'array' or jsonb_array_length(item->'options')<2 or not ((item->'options') ? (criteria->>qid))) then raise exception 'Проверьте варианты и ключ'; end if;
 end loop;
 insert into public.assignments(class_id,title,questions) values(classroom,caption,items) returning id into result;
 insert into public.rubrics values(result,criteria::text); return result;
end $$;
create function public.save_work(task uuid, responses jsonb, finish boolean) returns void language plpgsql security definer set search_path='' as $$
declare qs jsonb; key jsonb; item jsonb; qid text;
begin
 select a.questions,r.criteria::jsonb into strict qs,key from public.assignments a join public.rubrics r on r.assignment_id=a.id join public.class_members m on m.class_id=a.class_id where a.id=task and m.student_id=auth.uid();
 insert into public.attempts values(task,auth.uid(),responses,finish) on conflict(assignment_id,student_id) do update set answers=excluded.answers,submitted=excluded.submitted where not attempts.submitted;
 if not found then raise exception 'Работа уже отправлена'; end if;
 if finish then
 for item in select * from jsonb_array_elements(qs) loop
 qid:=item->>'id';
 if coalesce(length(trim(responses->>qid)),0)=0 then raise exception 'Заполните все ответы'; end if;
 if item->>'kind'='choice' then
 insert into public.marks values(task,auth.uid(),qid,case when responses->>qid=key->>qid then (item->>'max')::numeric else 0 end,'Проверено по ключу');
 end if; end loop;
 end if;
end $$;
create function public.mark_answer(task uuid, learner uuid, question text, score numeric, reason text) returns void language plpgsql security definer set search_path='' as $$
declare maximum numeric;
begin
 select (q->>'max')::numeric into strict maximum from public.assignments a join public.classes c on c.id=a.class_id cross join lateral jsonb_array_elements(a.questions) q join public.attempts t on true where a.id=task and c.owner_id=auth.uid() and t.assignment_id=task and t.student_id=learner and t.submitted and q->>'id'=question;
 if score is null or score not between 0 and maximum or round(score,2)<>score or length(trim(reason))=0 then raise exception 'Проверьте балл и комментарий'; end if;
 insert into public.marks values(task,learner,question,score,reason) on conflict(assignment_id,student_id,question_id) do update set points=excluded.points,note=excluded.note;
end $$;
revoke all on function public.join_class(uuid),public.publish_test(uuid,text,jsonb,jsonb),public.save_work(uuid,jsonb,boolean),public.mark_answer(uuid,uuid,text,numeric,text) from public,anon;
grant execute on function public.join_class(uuid),public.publish_test(uuid,text,jsonb,jsonb),public.save_work(uuid,jsonb,boolean),public.mark_answer(uuid,uuid,text,numeric,text) to authenticated;
commit;
