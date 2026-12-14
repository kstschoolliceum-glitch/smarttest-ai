import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { createClient, type User } from "@supabase/supabase-js";
import "./styles.css";
import { readAnswerKey } from "./keyImport";
import { demo3d } from "./demo";
import { kinds, AnswerField, type Item } from "./fields";
import { Figure } from "./Figure";
import { exportCsv, exportExcel } from "./report";

const db = createClient(
  "https://olquadmdjpzrejmhacoy.supabase.co",
  "sb_publishable_RvYwtizj1BrO8DzsKv4lkw_pzeH-0EL",
);
type Question = Item;
type Assignment = {
  id: string;
  class_id: string;
  title: string;
  questions: Question[];
};
type Classroom = { id: string; name: string; invite_code: string };
type Attempt = {
  assignment_id: string;
  student_id: string;
  submitted: boolean;
  answers: Record<string, string>;
};
type Mark = {
  assignment_id: string;
  student_id: string;
  question_id: string;
  points: number;
  note: string;
};
type Run = (action: () => Promise<void>) => void;
function check<T extends { data?: unknown; error: { message: string } | null }>(
  r: T,
): T["data"] {
  if (r.error) throw Error(r.error.message);
  return r.data;
}
function Login({ run, notify }: { run: Run; notify: (s: string) => void }) {
  const [email, E] = useState(""),
    [password, P] = useState(""),
    [register, R] = useState(false);
  return (
    <section className="login">
      <aside>
        <b>SmartTest AI</b>
        <h1>Школьные работы</h1>
        <p>СОР, задания и журнал класса</p>
      </aside>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            if (register) {
              const data = check(
                await db.auth.signUp({
                  email,
                  password,
                  options: {
                    emailRedirectTo: location.origin + location.pathname,
                  },
                }),
              );
              if (!data.session)
                notify("Проверьте почту и подтвердите регистрацию.");
            } else check(await db.auth.signInWithPassword({ email, password }));
          });
        }}
      >
        <h2>{register ? "Создать аккаунт" : "Вход в кабинет"}</h2>
        <label>
          Электронная почта
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => E(e.target.value)}
            required
          />
        </label>
        <label>
          Пароль
          <input
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => P(e.target.value)}
            required
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        <button>{register ? "Зарегистрироваться" : "Войти"}</button>
        <button type="button" className="plain" onClick={() => R(!register)}>
          {register ? "Уже есть аккаунт" : "Создать аккаунт"}
        </button>
      </form>
    </section>
  );
}
const fresh = (): Question => ({
  id: crypto.randomUUID(),
  prompt: "",
  kind: "open",
  options: [],
  max: 1,
});
function Builder({
  classes,
  run,
  done,
}: {
  classes: Classroom[];
  run: Run;
  done: () => Promise<void>;
}) {
  const [cid, C] = useState(classes[0]?.id || ""),
    [title, T] = useState(""),
    [qs, Q] = useState([fresh()]),
    [keys, K] = useState<Record<string, string>>({});
  const [sample, setSample] = useState<Record<string, string>>({});
  const [preview, showPreview] = useState(false),
    [status, setStatus] = useState("");
  async function saveDraft() {
    check(
      await db
        .from("teacher_drafts")
        .upsert(
          {
            content: { title, cid, qs, keys },
            updated_at: new Date().toISOString(),
          },
          { onConflict: "owner_id" },
        ),
    );
    setStatus("Черновик сохранён в вашем кабинете");
  }
  async function restoreDraft() {
    const row = check(
      await db.from("teacher_drafts").select("content").maybeSingle(),
    );
    if (!row) {
      setStatus("Сохранённых черновиков пока нет");
      return;
    }
    if (
      (title || qs.some((q) => q.prompt)) &&
      !window.confirm("Открыть сохранённый черновик вместо текущего?")
    )
      return;
    T(row.content.title);
    C(row.content.cid);
    Q(row.content.qs);
    K(row.content.keys);
    setStatus("Черновик открыт");
  }
  function move(i: number, offset: number) {
    const next = qs.slice();
    const j = i + offset;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    Q(next);
  }
  if (preview)
    return (
      <section>
        <h1>{title || "Предпросмотр СОР"}</h1>
        {qs.map((q, i) => (
          <fieldset key={q.id}>
            <legend>
              {i + 1}. {q.prompt}
            </legend>
            <Figure kind={q.figure} />
            <AnswerField
              q={q}
              value={sample[q.id] || ""}
              set={(v) => setSample({ ...sample, [q.id]: v })}
            />
          </fieldset>
        ))}
        <button onClick={() => showPreview(false)}>
          Вернуться к конструктору
        </button>
      </section>
    );
  const patch = (id: string, p: Partial<Question>) =>
    Q(qs.map((q) => (q.id === id ? { ...q, ...p } : q)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          check(
            await db.rpc("publish_test", {
              classroom: cid,
              caption: title,
              items: qs,
              criteria: keys,
            }),
          );
          T("");
          Q([fresh()]);
          K({});
          await done();
        });
      }}
    >
      <h2>Новая работа</h2>
      <div className="tools">
        <button type="button" className="plain" onClick={() => run(saveDraft)}>
          Сохранить черновик
        </button>
        <button
          type="button"
          className="plain"
          onClick={() => run(restoreDraft)}
        >
          Открыть черновик
        </button>
        <button
          type="button"
          className="plain"
          onClick={() => showPreview(true)}
        >
          Предпросмотр
        </button>
      </div>
      {status && <small role="status">{status}</small>}
      <button
        type="button"
        className="plain"
        onClick={() => {
          if (
            (title || qs.some((q) => q.prompt)) &&
            !window.confirm("Заменить текущий черновик демонстрационным СОР?")
          )
            return;
          const d = demo3d();
          Q(d.items);
          K(d.keys);
          T("3D-моделирование · 7 класс");
        }}
      >
        Использовать образец СОР · 7 класс · 14 баллов
      </button>
      <label>
        Класс
        <select value={cid} onChange={(e) => C(e.target.value)} required>
          <option value="">Выберите класс</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Название СОР
        <input value={title} onChange={(e) => T(e.target.value)} required />
      </label>
      {qs.map((q, i) => (
        <fieldset key={q.id}>
          <legend>Задание {i + 1}</legend>
          <Figure kind={q.figure} />
          <label>
            Вопрос
            <textarea
              required
              value={q.prompt}
              onChange={(e) => patch(q.id, { prompt: e.target.value })}
            />
          </label>
          <label>
            Тип ответа
            <select
              value={q.kind}
              onChange={(e) =>
                patch(q.id, { kind: e.target.value as Question["kind"] })
              }
            >
              {Object.entries(kinds).map(([v, name]) => (
                <option key={v} value={v}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {(q.kind === "choice" || q.kind === "multiple") && (
            <label>
              Варианты, каждый с новой строки
              <textarea
                required
                value={q.options.join("\n")}
                onChange={(e) =>
                  patch(q.id, { options: e.target.value.split("\n") })
                }
              />
            </label>
          )}
          <label>
            {q.kind === "choice"
              ? "Правильный вариант (точный текст)"
              : q.kind === "multiple"
                ? "Правильные варианты (массив JSON)"
                : q.kind === "numeric"
                  ? "Числовой ключ"
                  : q.kind === "boolean"
                    ? "Ключ: Верно или Неверно"
                    : q.kind === "short"
                      ? "Короткий ответ по ключу"
                      : "Критерий для учителя"}
            <input
              required
              value={keys[q.id] || ""}
              onChange={(e) => K({ ...keys, [q.id]: e.target.value })}
            />
          </label>
          {q.kind === "numeric" && (
            <label>
              Допустимая погрешность
              <input
                type="number"
                min="0"
                step="any"
                value={q.tolerance ?? 0}
                onChange={(e) =>
                  patch(q.id, { tolerance: Number(e.target.value) })
                }
              />
            </label>
          )}
          <label>
            Максимальный балл
            <input
              type="number"
              required
              min=".01"
              step=".01"
              max="100"
              value={q.max || ""}
              onChange={(e) => patch(q.id, { max: Number(e.target.value) })}
            />
          </label>
          <div className="tools">
            <button
              type="button"
              className="plain"
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              Выше
            </button>
            <button
              type="button"
              className="plain"
              disabled={i === qs.length - 1}
              onClick={() => move(i, 1)}
            >
              Ниже
            </button>
            <button
              type="button"
              className="plain"
              onClick={() => {
                const copy = { ...q, id: crypto.randomUUID() };
                Q([...qs.slice(0, i + 1), copy, ...qs.slice(i + 1)]);
                K({ ...keys, [copy.id]: keys[q.id] || "" });
              }}
            >
              Копировать
            </button>
          </div>
          {qs.length > 1 && (
            <button
              type="button"
              className="plain"
              onClick={() => Q(qs.filter((v) => v.id !== q.id))}
            >
              Удалить задание
            </button>
          )}
        </fieldset>
      ))}
      <button
        className="plain"
        type="button"
        onClick={() => Q([...qs, fresh()])}
      >
        + Добавить задание
      </button>
      <details>
        <summary>Импорт единого ключа</summary>
        <p>
          Файл JSON с номерами заданий и текстами ответов, например{" "}
          <code>{'{"1":"8","2":"Объяснение по критерию"}'}</code>. Проверьте
          ключи в карточках перед назначением.
        </p>
        <label>
          Выбрать файл ключа
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                run(async () => {
                  if (file.size > 200000)
                    throw Error("Максимальный размер ключа 200 КБ");
                  const next = readAnswerKey(await file.text(), qs);
                  K(next);
                  setStatus(
                    "Ключ сопоставлен. Проверьте ответы и критерии перед публикацией.",
                  );
                });
              e.target.value = "";
            }}
          />
        </label>
      </details>
      <button>Назначить классу</button>
    </form>
  );
}
function Work({
  task,
  attempt,
  run,
  done,
}: {
  task: Assignment;
  attempt?: Attempt;
  run: Run;
  done: () => Promise<void>;
}) {
  const [a, A] = useState(attempt?.answers || {}),
    [status, S] = useState(""),
    [locked, L] = useState(!!attempt?.submitted);
  const chain = useRef(Promise.resolve()),
    pending = useRef<null | Record<string, string>>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = (answers: Record<string, string>, finish: boolean) => {
    const operation = chain.current.then(async () => {
      check(
        await db.rpc("save_work", {
          task: task.id,
          responses: answers,
          finish,
        }),
      );
    });
    chain.current = operation.catch(() => {});
    return operation;
  };
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (pending.current) void save(pending.current, false).catch(() => {});
    },
    [],
  );
  function edit(id: string, value: string) {
    const next = { ...a, [id]: value };
    A(next);
    pending.current = next;
    clearTimeout(timer.current);
    S("Сохранение…");
    timer.current = setTimeout(() => {
      pending.current = null;
      save(next, false).then(
        () => S("Черновик сохранён"),
        (err) => S(err.message),
      );
    }, 350);
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        pending.current = null;
        L(true);
        run(async () => {
          try {
            await save(a, true);
          } catch (err) {
            L(false);
            throw err;
          }
          S("Работа отправлена");
          await done();
        });
      }}
    >
      <h2>{task.title}</h2>
      {task.questions.map((q, i) => (
        <fieldset key={q.id}>
          <legend>
            {i + 1}. {q.prompt} · {q.max} б.
          </legend>
          <Figure kind={q.figure} />
          <AnswerField
            q={q}
            value={a[q.id] || ""}
            disabled={locked}
            set={(v) => edit(q.id, v)}
          />
        </fieldset>
      ))}
      <small aria-live="polite">{status}</small>
      {locked ? (
        <p>Работа отправлена</p>
      ) : (
        <button>Отправить на проверку</button>
      )}
    </form>
  );
}
function Journal({
  tasks,
  attempts,
  marks,
  criteria,
  run,
  refresh,
}: {
  tasks: Assignment[];
  attempts: Attempt[];
  marks: Mark[];
  criteria: Record<string, Record<string, string>>;
  run: Run;
  refresh: () => Promise<void>;
}) {
  const submitted = attempts.filter((a) => a.submitted);
  const rows = submitted.flatMap((a) => {
    const task = tasks.find((t) => t.id === a.assignment_id);
    return (
      task?.questions.map((q) => {
        const m = marks.find(
          (m) =>
            m.assignment_id === task.id &&
            m.student_id === a.student_id &&
            m.question_id === q.id,
        );
        return {
          work: task.title,
          student: a.student_id,
          question: q.prompt,
          answer: a.answers[q.id] || "",
          max: q.max,
          points: m?.points ?? null,
          note: m?.note || "Ожидает проверки",
        };
      }) || []
    );
  });
  const pending = rows.filter((r) => r.points === null).length;
  return (
    <section>
      <h2>Журнал проверки</h2>
      {rows.length > 0 && (
        <>
          <div className="summary">
            <article>
              <strong>{submitted.length}</strong>Сдано работ
            </article>
            <article>
              <strong>{pending}</strong>Ответов ждут проверки
            </article>
          </div>
          <div className="tools">
            <button
              className="plain"
              onClick={() => run(async () => exportExcel(rows))}
            >
              Скачать Excel
            </button>
            <button className="plain" onClick={() => exportCsv(rows)}>
              Скачать CSV
            </button>
          </div>
        </>
      )}
      {!submitted.length && <p>Здесь появятся отправленные работы.</p>}
      {submitted.map((a) => {
        const t = tasks.find((t) => t.id === a.assignment_id);
        if (!t) return null;
        return (
          <details key={a.student_id + t.id}>
            <summary>
              {t.title} · ученик {a.student_id.slice(0, 8)}
            </summary>
            {t.questions.map((q) => {
              const m = marks.find(
                (m) =>
                  m.assignment_id === t.id &&
                  m.student_id === a.student_id &&
                  m.question_id === q.id,
              );
              return (
                <form
                  key={q.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run(async () => {
                      check(
                        await db.rpc("mark_answer", {
                          task: t.id,
                          learner: a.student_id,
                          question: q.id,
                          score: Number(f.get("score")),
                          reason: f.get("reason"),
                        }),
                      );
                      await refresh();
                    });
                  }}
                >
                  <b>{q.prompt}</b>
                  <p>Ответ ученика · {a.answers[q.id]}</p>
                  <p>Критерий · {criteria[t.id]?.[q.id]}</p>
                  <strong>
                    {m
                      ? m.points + " / " + q.max + " б."
                      : "Ожидает ручной проверки"}
                  </strong>
                  <label>
                    Балл
                    <input
                      name="score"
                      type="number"
                      min="0"
                      max={q.max}
                      step=".01"
                      defaultValue={m?.points}
                      required
                    />
                  </label>
                  <label>
                    Комментарий
                    <input name="reason" defaultValue={m?.note} required />
                  </label>
                  <button>Сохранить оценку</button>
                </form>
              );
            })}
            <button
              onClick={() =>
                run(async () => {
                  check(
                    await db.rpc("release_result", {
                      task: t.id,
                      learner: a.student_id,
                    }),
                  );
                  await refresh();
                  window.alert("Результат опубликован для ученика");
                })
              }
            >
              Показать результат ученику
            </button>
          </details>
        );
      })}
    </section>
  );
}
function Desk({ user, run }: { user: User; run: Run }) {
  const [teacher, H] = useState(false),
    [loaded, B] = useState(false),
    [classes, C] = useState<Classroom[]>([]),
    [tasks, T] = useState<Assignment[]>([]),
    [attempts, A] = useState<Attempt[]>([]),
    [marks, M] = useState<Mark[]>([]),
    [criteria, K] = useState<Record<string, Record<string, string>>>({}),
    [page, P] = useState("Работы"),
    [active, V] = useState(""),
    [field, F] = useState("");
  async function refresh() {
    const [roles, cl, ts, at, ms, rub] = await Promise.all([
      db.from("teachers").select("id").eq("id", user.id),
      db.from("classes").select("*"),
      db.from("assignments").select("*"),
      db.from("attempts").select("*"),
      db.from("marks").select("*"),
      db.from("rubrics").select("*"),
    ]);
    H(!!check(roles)?.length);
    C(check(cl) || []);
    T(check(ts) || []);
    A(check(at) || []);
    M(check(ms) || []);
    K(
      Object.fromEntries(
        (check(rub) || []).map((r) => [
          r.assignment_id,
          JSON.parse(r.criteria),
        ]),
      ),
    );
    B(true);
  }
  useEffect(() => {
    run(refresh);
  }, [user.id]);
  const task = tasks.find((t) => t.id === active);
  return (
    <div className="layout">
      <nav>
        <b>SmartTest AI</b>
        <p>{teacher ? "Кабинет учителя" : "Кабинет ученика"}</p>
        {(teacher
          ? ["Работы", "Классы", "Конструктор", "Журнал"]
          : ["Работы", "Мой класс"]
        ).map((n) => (
          <button
            className={page === n ? "sel" : ""}
            key={n}
            onClick={() => {
              P(n);
              V("");
            }}
          >
            {n}
          </button>
        ))}
        <button
          onClick={() =>
            run(async () => {
              check(await db.auth.signOut());
            })
          }
        >
          Выйти
        </button>
      </nav>
      <main>
        {!loaded ? (
          <section>
            <h2>Загрузка кабинета</h2>
            <button onClick={() => run(refresh)}>Обновить</button>
          </section>
        ) : page === "Конструктор" ? (
          <Builder
            classes={classes}
            run={run}
            done={async () => {
              await refresh();
              P("Работы");
            }}
          />
        ) : page === "Журнал" ? (
          <Journal
            tasks={tasks}
            attempts={attempts}
            marks={marks}
            criteria={criteria}
            run={run}
            refresh={refresh}
          />
        ) : page === "Работы" ? (
          task && !teacher ? (
            <Work
              key={task.id}
              task={task}
              attempt={attempts.find(
                (a) => a.assignment_id === task.id && a.student_id === user.id,
              )}
              run={run}
              done={refresh}
            />
          ) : (
            <section>
              <h1>{teacher ? "Назначенные работы" : "Мои работы"}</h1>
              {!tasks.length && (
                <p>
                  {teacher
                    ? "Создайте класс и назначьте первую работу в конструкторе."
                    : "Вступите в класс по коду учителя. Здесь появятся назначенные СОР."}
                </p>
              )}
              {tasks.map((t) => (
                <article key={t.id}>
                  <h3>{t.title}</h3>
                  {!teacher && marks.some((m) => m.assignment_id === t.id) && (
                    <p>
                      Ваш результат ·{" "}
                      {marks
                        .filter((m) => m.assignment_id === t.id)
                        .reduce(
                          (sum, m) => sum + Math.round(m.points * 100),
                          0,
                        ) / 100}{" "}
                      б.
                    </p>
                  )}
                  <span>
                    {t.questions.length} зад. ·{" "}
                    {t.questions.reduce(
                      (s, q) => s + Math.round(q.max * 100),
                      0,
                    ) / 100}{" "}
                    б.
                  </span>
                  {!teacher && (
                    <button onClick={() => V(t.id)}>
                      {attempts.some(
                        (a) => a.assignment_id === t.id && a.submitted,
                      )
                        ? "Посмотреть ответы"
                        : "Открыть работу"}
                    </button>
                  )}
                </article>
              ))}
            </section>
          )
        ) : (
          <section>
            <h1>{page}</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  if (teacher)
                    check(
                      await db.from("classes").insert({ name: field.trim() }),
                    );
                  else
                    check(await db.rpc("join_class", { code: field.trim() }));
                  await refresh();
                  F("");
                  if (!teacher) P("Работы");
                });
              }}
            >
              <label>
                {teacher ? "Название класса" : "Код приглашения от учителя"}
                <input
                  required
                  value={field}
                  onChange={(e) => F(e.target.value)}
                />
              </label>
              <button>{teacher ? "Создать класс" : "Вступить в класс"}</button>
            </form>
            {classes.map((c) => (
              <article key={c.id}>
                <h3>{c.name}</h3>
                <label>
                  Код приглашения
                  <input
                    readOnly
                    value={c.invite_code}
                    onFocus={(e) => e.target.select()}
                  />
                </label>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
function App() {
  const [user, U] = useState<User | null>(null),
    [message, N] = useState("");
  const run: Run = (action) => {
    N("");
    action().catch((e) => N(e.message || "Не удалось выполнить действие"));
  };
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, session) =>
      U(session?.user || null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <>
      {message && (
        <div role="status" className="notice">
          {message}
          <button onClick={() => N("")}>Закрыть</button>
        </div>
      )}
      {user ? (
        <Desk key={user.id} run={run} user={user} />
      ) : (
        <Login run={run} notify={N} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
