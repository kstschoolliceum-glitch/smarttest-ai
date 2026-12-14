type Item = {
  id: string;
  prompt: string;
  kind: "open" | "choice";
  max: number;
  options: string[];
  figure?: string;
};
export function demo3d() {
  const items: Item[] = [],
    keys: Record<string, string> = {};
  function add(
    prompt: string,
    key: string,
    max: number,
    options: string[] = [],
    figure?: string,
  ) {
    const id = crypto.randomUUID();
    items.push({
      id,
      prompt,
      kind: options.length ? "choice" : "open",
      max,
      options,
      figure,
    });
    keys[id] = key;
  }
  add(
    "1.1. Как врачи используют 3D-модель органа до операции?",
    "Планирование операции или изучение индивидуального строения органа.",
    1,
  );
  add(
    "1.2. Приведите пример использования 3D-моделей в кино или играх.",
    "Создание персонажей, декораций или объектов виртуальной среды.",
    1,
  );
  ["Сфера", "Куб", "Цилиндр"].forEach((k, i) =>
    add(
      "2." + (i + 1) + ". Назовите тело под номером " + (i + 1) + ".",
      k,
      1,
      [],
      "robot",
    ),
  );
  const tools = [
    "Выдавливание грани",
    "Перемещение",
    "Вращение",
    "Масштабирование",
    "Построение окружности",
    "Построение отрезка",
  ];
  tools.forEach((k, i) =>
    add(
      "3." +
        (i + 1) +
        ". Выберите назначение инструмента, показанного на рисунке.",
      k,
      0.5,
      tools,
      "tool" + i,
    ),
  );
  add("4.1. Какое тело добавлено в программу?", "Цилиндр.", 1, [], "blocks");
  add(
    "4.2. Укажите ось и угол поворота.",
    "Ось X, 90 градусов.",
    1,
    [],
    "blocks",
  );
  add(
    "4.3. Укажите ось и величину перемещения.",
    "Ось Z, 12 единиц.",
    1,
    [],
    "blocks",
  );
  ["Масштабирование", "Перемещение", "Вращение"].forEach((k, i) =>
    add(
      "5." + (i + 1) + ". Какое преобразование произошло?",
      k,
      1,
      [],
      "change" + i,
    ),
  );
  return { items, keys };
}
