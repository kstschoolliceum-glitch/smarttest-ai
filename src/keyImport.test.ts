import { expect, it } from "vitest";
import { readAnswerKey } from "./keyImport";
import { demo3d } from "./demo";
const qs = [
  { id: "a", kind: "choice", options: ["A", "B"] },
  { id: "b", kind: "open", options: [] },
];
it("maps a complete numbered key", () =>
  expect(readAnswerKey('{"1":"A","2":"Рубрика"}', qs)).toEqual({
    a: "A",
    b: "Рубрика",
  }));
it("accepts stable ids after reordering", () =>
  expect(readAnswerKey('{"a":"B","b":"ok"}', [...qs].reverse())).toEqual({
    b: "ok",
    a: "B",
  }));
it("rejects unknown options", () =>
  expect(() => readAnswerKey('{"1":"Z","2":"ok"}', qs)).toThrow());
it("rejects incomplete keys", () =>
  expect(() => readAnswerKey('{"1":"A"}', qs)).toThrow());
it("provides a complete 14-point demonstration", () => {
  const d = demo3d();
  expect(d.items.reduce((s, q) => s + q.max, 0)).toBe(14);
  expect(readAnswerKey(JSON.stringify(d.keys), d.items)).toEqual(d.keys);
});
