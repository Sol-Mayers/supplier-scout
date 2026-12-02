// Проверка, что всё дерево компонентов рендерится без runtime-ошибок.
import { renderToString } from "react-dom/server";
import { createElement } from "react";

// Полиfills для Node-окружения
(globalThis as any).localStorage = {
  store: new Map<string, string>(),
  getItem(k: string) {
    return this.store.get(k) ?? null;
  },
  setItem(k: string, v: string) {
    this.store.set(k, v);
  },
  removeItem(k: string) {
    this.store.delete(k);
  },
};
(globalThis as any).document = {
  documentElement: { dataset: {} },
  createElement: () => ({ style: {}, select: () => {}, remove: () => {} }),
  body: { appendChild: () => {}, removeChild: () => {} },
};
(globalThis as any).navigator = { clipboard: { writeText: async () => true } };

import { App } from "../src/App";
import { AppProvider } from "../src/store/AppContext";

const html = renderToString(createElement(AppProvider, null, createElement(App)));

const checks: [string, boolean][] = [
  ["рендерится бренд", html.includes("Supplier Scout")],
  ["рендерится счётчик результатов", /поставщик/.test(html)],
  ["рендерятся карточки", html.includes("score-ring")],
  ["рендерится сайдбар", html.includes("Категория товара")],
  ["рендерится рекомендация", html.includes("Рекомендуем написать первым") || html.includes("Стоит написать")],
  ["рендерится блок весов", html.includes("Что важно для решения")],
  ["рендерятся источники", html.includes("2ГИС") && html.includes("ПромПортал")],
  ["есть реальное имя поставщика из данных", html.includes("АгроМол") || html.includes("Зелёная роща")],
  ["показан минимальный заказ", html.includes("мин. заказ")],
  ["показан ценовой уровень", html.includes("₽")],
];

let fails = 0;
for (const [name, ok] of checks) {
  if (!ok) {
    fails++;
    console.log("FAIL:", name);
  } else console.log("ok  :", name);
}
console.log(`\nдлина HTML: ${html.length}`);
console.log(fails === 0 ? "RENDER OK" : `${fails} RENDER FAILURES`);
process.exit(fails ? 1 : 0);
