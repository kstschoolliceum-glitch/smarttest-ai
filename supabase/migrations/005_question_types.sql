begin;
create or replace function public.publish_test(classroom uuid, caption text, items jsonb, criteria jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare item jsonb; result uuid; qid text;
begin
 if not exists(select from public.classes where id=classroom and owner_id=auth.uid()) then raise exception 'Нет доступа к классу'; end if;
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 100 or jsonb_typeof(criteria) is distinct from 'object' then raise exception 'Проверьте задания'; end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(items) x)<>jsonb_array_length(items) then raise exception 'Повтор идентификатора'; end if;
 for item in select * from jsonb_array_elements(items) loop
 qid:=item->>'id';
 if qid is null or item->>'kind' is null or item->>'kind' not in ('choice','open','multiple','boolean','short','numeric','code','formula') or coalesce(length(trim(item->>'prompt')),0)=0 or coalesce((item->>'max')::numeric,0) not between 0.01 and 100 or round((item->>'max')::numeric,2)<>(item->>'max')::numeric or coalesce(length(trim(criteria->>qid)),0)=0 then raise exception 'Проверьте вопрос и критерий'; end if;
 if item->>'kind'='choice' and (jsonb_typeof(item->'options') is distinct from 'array' or jsonb_array_length(item->'options')<2 or not ((item->'options') ? (criteria->>qid))) then raise exception 'Проверьте варианты и ключ'; end if;
 if item->>'kind' in ('choice','multiple') and (select count(distinct opt) from jsonb_array_elements_text(item->'options') opt)<>jsonb_array_length(item->'options') then raise exception 'Варианты должны отличаться'; end if;
 if item->>'kind'='multiple' then
  if jsonb_typeof(item->'options') is distinct from 'array' or jsonb_array_length(item->'options')<2 or jsonb_typeof((criteria->>qid)::jsonb) is distinct from 'array' or jsonb_array_length((criteria->>qid)::jsonb)<1 or not ((item->'options') @> (criteria->>qid)::jsonb) then raise exception 'Проверьте ключ множественного выбора'; end if;
 end if;
 if item->>'kind'='boolean' and (criteria->>qid) not in ('Верно','Неверно') then raise exception 'Ключ должен быть Верно или Неверно'; end if;
 if item->>'kind'='numeric' and ((criteria->>qid) !~ '^[+-]?[0-9]+([.,][0-9]+)?$' or coalesce((item->>'tolerance')::numeric,0)<0) then raise exception 'Некорректный числовой ключ или погрешность'; end if;
 end loop;
 insert into public.assignments(class_id,title,questions) values(classroom,caption,items) returning id into result;
 insert into public.rubrics values(result,criteria::text); return result;
end $$;
create or replace function public.save_work(task uuid, responses jsonb, finish boolean) returns void language plpgsql security definer set search_path='' as $$
declare qs jsonb; key jsonb; item jsonb; qid text; correct boolean; response text; selected jsonb;
begin
 select a.questions,r.criteria::jsonb into strict qs,key from public.assignments a join public.rubrics r on r.assignment_id=a.id join public.class_members m on m.class_id=a.class_id where a.id=task and m.student_id=auth.uid();
 insert into public.attempts values(task,auth.uid(),responses,finish) on conflict(assignment_id,student_id) do update set answers=excluded.answers,submitted=excluded.submitted where not attempts.submitted;
 if not found then raise exception 'Работа уже отправлена'; end if;
 if finish then
 for item in select * from jsonb_array_elements(qs) loop
 qid:=item->>'id';
 if coalesce(length(trim(responses->>qid)),0)=0 then raise exception 'Заполните все ответы'; end if;
 response:=responses->>qid;
 if item->>'kind' in ('choice','boolean','short','numeric','multiple') then
 case item->>'kind'
 when 'short' then correct:=lower(trim(response))=lower(trim(key->>qid));
 when 'numeric' then
 if response !~ '^[+-]?[0-9]+([.,][0-9]+)?$' then raise exception 'Введите числовой ответ'; end if;
 correct:=abs(replace(response,',','.')::numeric-replace(key->>qid,',','.')::numeric)<=coalesce((item->>'tolerance')::numeric,0);
 when 'multiple' then
 selected:=response::jsonb;
 if jsonb_typeof(selected) is distinct from 'array' or jsonb_array_length(selected)=0 or not ((item->'options') @> selected) then raise exception 'Выберите варианты ответа';end if;
 correct:=selected @> (key->>qid)::jsonb and selected <@ (key->>qid)::jsonb;
 else correct:=response=key->>qid;
 end case;
 insert into public.marks values(task,auth.uid(),qid,case when correct then (item->>'max')::numeric else 0 end,'Проверено по ключу');
 end if; end loop;
 end if;
end $$;
commit;
