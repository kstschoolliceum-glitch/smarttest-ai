const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
(async () => {
  const users = JSON.parse(
    fs.readFileSync(process.env.SCHOOL_TEST_USERS, "utf8"),
  );
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--no-sandbox"],
    ...(process.env.HTTPS_PROXY
      ? {
          proxy: {
            server: process.env.HTTPS_PROXY,
            bypass: "localhost,127.0.0.1",
          },
        }
      : {}),
  });
  try {
    async function login(user) {
      const page = await browser.newPage({
        ignoreHTTPSErrors: process.env.SCHOOL_TEST_PROXY_TLS === "1",
        viewport: { width: 1366, height: 768 },
      });
      await page.goto(
        process.env.SCHOOL_TEST_URL ||
          "https://kstschoolliceum-glitch.github.io/smarttest-ai/",
        { waitUntil: "domcontentloaded" },
      );
      await page.getByLabel("Электронная почта").fill(user.email);
      await page.getByLabel("Пароль", { exact: true }).fill(user.password);
      await page.getByRole("button", { name: "Войти", exact: true }).click();
      await expect(page.getByRole("button", { name: "Выйти" })).toBeVisible({
        timeout: 30000,
      });
      return page;
    }
    const t = await login(users[0]);
    console.log("Teacher signed in");
    const s = await login(users[1]);
    console.log("Student signed in");
    const stamp = Date.now();
    const name = "Пробный класс " + stamp,
      title = "Проверка СОР " + stamp;
    await t.getByRole("button", { name: "Классы", exact: true }).click();
    await t.getByLabel("Название класса").fill(name);
    await t.getByRole("button", { name: "Создать класс" }).click();
    const invite = await t
      .locator("article")
      .filter({ hasText: name })
      .getByLabel("Код приглашения")
      .inputValue();
    await t.getByRole("button", { name: "Конструктор" }).click();
    await t.getByRole("combobox").first().selectOption({ label: name });
    await t.getByLabel("Название СОР").fill(title);
    const first = t.locator("fieldset").first();
    await first
      .getByLabel("Вопрос", { exact: true })
      .fill("Сколько бит в байте?");
    await first.getByRole("combobox").selectOption("choice");
    await first.getByLabel(/Варианты, каждый/).fill("4\n8\n16");
    await first.getByLabel(/Правильный вариант/).fill("8");
    await first.getByLabel("Максимальный балл").fill("0.5");
    await t.getByRole("button", { name: /Добавить задание/ }).click();
    const second = t.locator("fieldset").nth(1);
    await second
      .getByLabel("Вопрос", { exact: true })
      .fill("Что такое алгоритм?");
    await second
      .getByLabel("Критерий для учителя")
      .fill("Последовательность действий");
    await second.getByLabel("Максимальный балл").fill("2");
    await t.getByRole("button", { name: "Назначить классу" }).click();
    await expect(t.getByRole("heading", { name: title })).toBeVisible();
    await s.getByRole("button", { name: "Мой класс" }).click();
    await s.getByLabel(/Код приглашения/).fill(invite);
    await s.getByRole("button", { name: "Вступить в класс" }).click();
    const card = s.locator("article").filter({ hasText: title });
    await card.getByRole("button").click();
    await s.getByLabel("8", { exact: true }).check();
    await s
      .getByLabel("Что такое алгоритм?", { exact: true })
      .fill("Последовательность действий");
    await expect(
      s.getByText("Черновик сохранён", { exact: true }),
    ).toBeVisible();
    await s.reload();
    await card.getByRole("button").click();
    await expect(
      s.getByLabel("Что такое алгоритм?", { exact: true }),
    ).toHaveValue("Последовательность действий");
    await s.getByRole("button", { name: "Отправить на проверку" }).click();
    await expect(
      s.getByText("Работа отправлена", { exact: true }).first(),
    ).toBeVisible();
    await t.reload();
    await t.getByRole("button", { name: "Журнал" }).click();
    const details = t.locator("details").filter({ hasText: title });
    await details.locator("summary").click();
    await expect(
      details.getByText("0.5 / 0.5 б.", { exact: true }),
    ).toBeVisible();
    const open = details
      .locator("form")
      .filter({ hasText: "Ожидает ручной проверки" });
    await open.getByLabel("Балл", { exact: true }).fill("1.5");
    await open.getByLabel("Комментарий").fill("Критерий выполнен частично");
    await open.getByRole("button", { name: "Сохранить оценку" }).click();
    await expect(
      details.getByText("1.5 / 2 б.", { exact: true }),
    ).toBeVisible();
    console.log(
      "PASS class, publish, join, resume, submit, auto-score, manual review",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
