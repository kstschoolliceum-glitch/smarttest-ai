import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
try {
  await db.exec(`create role authenticated;create role anon;create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated;`);
  for (const name of (await readdir("supabase/migrations")).sort())
    await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
  await db.exec(await readFile("tests/school-cycle.sql", "utf8"));
  const teacher = "10000000-0000-4000-8000-000000000001",
    classroom = "20000000-0000-4000-8000-000000000001";
  const students = Array.from(
    { length: 100 },
    (_, i) => "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
  );
  for (const id of [teacher, ...students])
    await db.query("insert into auth.users values($1)", [id]);
  await db.query("insert into public.teachers values($1)", [teacher]);
  async function asUser(id, fn) {
    return db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      return fn(tx);
    });
  }
  const items = Array.from({ length: 10 }, (_, i) => ({
    id: "q" + i,
    kind: "open",
    prompt: "Объясните " + (i + 1),
    max: 1,
  }));
  const keys = Object.fromEntries(
    items.map((q) => [q.id, "Синтетический критерий"]),
  );
  const { code, task } = await asUser(teacher, async (tx) => {
    const cl = await tx.query(
      "insert into public.classes(id,name) values($1,'Synthetic') returning invite_code",
      [classroom],
    );
    const test = await tx.query(
      "select public.publish_test($1,'Synthetic',$2,$3) as task",
      [classroom, JSON.stringify(items), JSON.stringify(keys)],
    );
    return { code: cl.rows[0].invite_code, task: test.rows[0].task };
  });
  await Promise.all(
    students.map((student, i) =>
      asUser(student, async (tx) => {
        await tx.query("select public.join_class($1)", [code]);
        const answers = Object.fromEntries(
          items.map((q) => [q.id, "Ответ " + i + " " + q.id]),
        );
        await tx.query("select public.save_work($1,$2,true)", [
          task,
          JSON.stringify(answers),
        ]);
      }),
    ),
  );
  const totals = await db.query(
    "select count(*)::int as n,sum(jsonb_array_length(jsonb_path_query_array(answers,'$.*')))::int as answers from public.attempts",
  );
  assert.deepEqual(totals.rows[0], { n: 100, answers: 1000 });
  await assert.rejects(
    asUser(students[0], (tx) =>
      tx.query("select public.save_work($1,$2,false)", [task, "{}"]),
    ),
    /отправлена/,
  );
  await assert.rejects(
    asUser(teacher, (tx) =>
      tx.query("select public.release_result($1,$2)", [task, students[0]]),
    ),
    /все ответы/,
  );
  await asUser(teacher, async (tx) => {
    for (const q of items)
      await tx.query("select public.mark_answer($1,$2,$3,0.5,$4)", [
        task,
        students[0],
        q.id,
        "Половина",
      ]);
    await tx.query("select public.release_result($1,$2)", [task, students[0]]);
  });
  for (const [i, n] of [
    [0, 10],
    [1, 0],
  ])
    assert.equal(
      (
        await asUser(students[i], (tx) =>
          tx.query("select count(*)::int as n from public.marks"),
        )
      ).rows[0].n,
      n,
    );
  console.log(
    "PASS migrations, RLS, manual and automatic scoring, release, duplicate submission; 100 accounts, 100 submissions, 1000 answers. PGlite serializes database transactions.",
  );
} finally {
  await db.close();
}
