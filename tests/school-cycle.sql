-- Run in an isolated transaction on a migrated Supabase database.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000001001'),('00000000-0000-4000-8000-000000001002');
insert into public.teachers values ('00000000-0000-4000-8000-000000001001');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000001001';
insert into public.classes(id,name,invite_code) values ('00000000-0000-4000-8000-000000002001','Synthetic','00000000-0000-4000-8000-000000002002');
select set_config('test.task',public.publish_test('00000000-0000-4000-8000-000000002001','Synthetic','[{"id":"a","kind":"choice","prompt":"2+2","max":0.5,"options":["4","5"]},{"id":"b","kind":"open","prompt":"Explain","max":2}]','{"a":"4","b":"Reasoning"}')::text,true);
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000001002';
select public.join_class('00000000-0000-4000-8000-000000002002');
select public.save_work(current_setting('test.task')::uuid,'{"a":"4"}',false);
select public.save_work(current_setting('test.task')::uuid,'{"a":"4","b":"Two pairs"}',true);
do $$begin if exists(select from public.rubrics) or exists(select from public.marks) then raise exception 'Key or grade leak'; end if; end$$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000001001';
do $$begin if (select count(*) from public.marks where assignment_id=current_setting('test.task')::uuid and points=.5)<>1 then raise exception 'Automatic score failed'; end if; end$$;
select public.mark_answer(current_setting('test.task')::uuid,'00000000-0000-4000-8000-000000001002','b',1.5,'Criterion met');
do $$begin if (select sum(points) from public.marks where assignment_id=current_setting('test.task')::uuid)<>2 then raise exception 'Teacher review failed'; end if; end$$;
rollback;
