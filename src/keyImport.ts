type Prompt = { id: string; kind: string; options: string[] };
export function readAnswerKey(text: string, questions: Prompt[]) {
  const raw: unknown = JSON.parse(text);
  if (!raw || Array.isArray(raw) || typeof raw !== "object")
    throw Error("Ключ должен быть объектом JSON.");
  const entries = Object.entries(raw);
  if (entries.length !== questions.length)
    throw Error("Число ответов в ключе должно совпадать с числом вопросов.");
  const result: Record<string, string> = {};
  questions.forEach((q, i) => {
    const value = Object.hasOwn(raw, q.id)
      ? Reflect.get(raw, q.id)
      : Reflect.get(raw, String(i + 1));
    if (typeof value !== "string" || !value.trim())
      throw Error("Нет ключа к вопросу " + (i + 1));
    if (q.kind === "choice" && !q.options.includes(value))
      throw Error("Ключ вопроса " + (i + 1) + " отсутствует среди вариантов.");
    result[q.id] = value;
  });
  return result;
}
