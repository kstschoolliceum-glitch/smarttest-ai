export type Kind =
  | "open"
  | "choice"
  | "short"
  | "numeric"
  | "multiple"
  | "boolean"
  | "code"
  | "formula";
export type Item = {
  id: string;
  prompt: string;
  kind: Kind;
  options: string[];
  max: number;
  figure?: string;
  tolerance?: number;
};
export const kinds: Record<Kind, string> = {
  open: "Развёрнутый ответ",
  choice: "Один вариант",
  multiple: "Несколько вариантов",
  boolean: "Верно / неверно",
  short: "Короткий ответ по ключу",
  numeric: "Числовой ответ",
  code: "Программный код",
  formula: "Формула Excel",
};
export function answerOptions(q: Item) {
  return q.kind === "boolean" ? ["Верно", "Неверно"] : q.options;
}
export function AnswerField({
  q,
  value,
  set,
  disabled,
}: {
  q: Item;
  value: string;
  set: (s: string) => void;
  disabled?: boolean;
}) {
  if (q.kind === "multiple") {
    let active: string[] = [];
    try {
      active = JSON.parse(value || "[]");
    } catch {}
    return (
      <>
        {q.options.map((o, i) => (
          <label key={i} className="radio">
            <input
              type="checkbox"
              disabled={disabled}
              checked={active.includes(o)}
              onChange={(e) =>
                set(
                  JSON.stringify(
                    e.target.checked
                      ? [...active, o]
                      : active.filter((s) => s !== o),
                  ),
                )
              }
            />
            {o}
          </label>
        ))}
      </>
    );
  }
  if (q.kind === "choice" || q.kind === "boolean")
    return (
      <>
        {answerOptions(q).map((o, i) => (
          <label key={i} className="radio">
            <input
              type="radio"
              disabled={disabled}
              name={q.id}
              required
              checked={value === o}
              onChange={() => set(o)}
            />
            {o}
          </label>
        ))}
      </>
    );
  if (q.kind === "short" || q.kind === "numeric" || q.kind === "formula")
    return (
      <input
        disabled={disabled}
        required
        aria-label={q.prompt}
        inputMode={q.kind === "numeric" ? "decimal" : "text"}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    );
  return (
    <textarea
      disabled={disabled}
      className={q.kind === "code" ? "code" : undefined}
      aria-label={q.prompt}
      required
      value={value}
      onChange={(e) => set(e.target.value)}
    />
  );
}
