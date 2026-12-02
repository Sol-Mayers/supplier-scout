// Временный smoke-тест логики: скоринг, фильтры, экспорт.
import { SUPPLIERS, DISCOVERED } from "../src/data/suppliers";
import { CATEGORIES, SOURCES, REGION_OF_CITY } from "../src/data/catalog";
import { filterSuppliers, scoreSupplier, sortScored } from "../src/lib/match";
import { supplierContactsText, suppliersToCSV } from "../src/lib/export";
import type { CertId, Supplier } from "../src/types";

let fails = 0;
const check = (name: string, cond: boolean, extra = "") => {
  if (!cond) {
    fails++;
    console.log("FAIL:", name, extra);
  } else {
    console.log("ok  :", name);
  }
};

const weights = {
  geo: 2,
  price: 2,
  moq: 2,
  logistics: 1,
  docs: 2,
  reliability: 1,
};

// 1. Данные
check("SUPPLIERS > 30 записей", SUPPLIERS.length >= 30, `=${SUPPLIERS.length}`);
check("DISCOVERED > 0", DISCOVERED.length > 0, `=${DISCOVERED.length}`);
check(
  "все sourceId валидны",
  SUPPLIERS.every((s) => SOURCES.some((x) => x.id === s.sourceId)),
);
check(
  "все categories валидны",
  SUPPLIERS.every((s) =>
    s.categories.every((c) => CATEGORIES.some((x) => x.id === c)),
  ),
);
check(
  "все города имеют регион",
  SUPPLIERS.every((s) => !!REGION_OF_CITY[s.city]),
  SUPPLIERS.filter((s) => !REGION_OF_CITY[s.city])
    .map((s) => s.city)
    .join(","),
);
check(
  "id уникальны",
  new Set(SUPPLIERS.map((s) => s.id)).size === SUPPLIERS.length,
);
check(
  "у всех есть хоть один контакт",
  SUPPLIERS.every((s) => !!(s.phone || s.email || s.site)),
);

// 2. Скоринг
const prefs = {
  city: "Москва",
  maxMinOrder: 100000,
  maxPriceLevel: 2,
  requireDocs: true,
  requiredCerts: ["haccp"] as const,
};
const scored = SUPPLIERS.map((s) => scoreSupplier(s, weights, prefs));
check(
  "балл в диапазоне 0..100",
  scored.every((r) => r.total >= 0 && r.total <= 100),
);
check(
  "есть parts по всем критериям",
  scored.every((r) => r.parts.length === 6),
);

const moscow = scored.filter((r) => r.supplier.city === "Москва");
const other = scored.filter(
  (r) => r.supplier.city !== "Москва" && !r.supplier.federal,
);
const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
check(
  "московский поставщик баллится выше чужого регионального",
  avg(moscow.map((r) => r.total)) > avg(other.map((r) => r.total)),
  `msk=${avg(moscow.map((r) => r.total)).toFixed(1)} other=${avg(other.map((r) => r.total)).toFixed(1)}`,
);

// Смена весов должна менять порядок
const docsHeavy = { ...weights, docs: 3, geo: 0, price: 0, moq: 0 };
const byDocs = sortScored(
  SUPPLIERS.map((s) => scoreSupplier(s, docsHeavy, prefs)),
  "score",
);
check(
  "топ при весах «документы» имеет docsReady",
  byDocs.slice(0, 5).every((r) => r.supplier.docsReady),
  byDocs
    .slice(0, 5)
    .map((r) => `${r.supplier.name}:${r.total}`)
    .join(" | "),
);

// 3. Фильтры
const baseFilters = {
  categories: [],
  city: "",
  allowFederal: true,
  maxMinOrder: null,
  maxPriceLevel: null,
  certs: [],
  ownFleetOnly: false,
  toWarehouseOnly: false,
  docsOnly: false,
  stages: [],
  sources: [],
};
const ctx = { stages: {}, query: "", city: "" };
check(
  "без фильтров — всё",
  filterSuppliers(SUPPLIERS, baseFilters, ctx).length === SUPPLIERS.length,
);
check(
  "фильтр по категории dairy",
  filterSuppliers(
    SUPPLIERS,
    { ...baseFilters, categories: ["dairy"] },
    ctx,
  ).every((s) => s.categories.includes("dairy")),
);
check(
  "фильтр по городу Москва + федеральные",
  filterSuppliers(
    SUPPLIERS,
    { ...baseFilters, city: "Москва", allowFederal: true },
    ctx,
  ).length >
    filterSuppliers(
      SUPPLIERS,
      { ...baseFilters, city: "Москва", allowFederal: false },
      ctx,
    ).length,
);
check(
  "docsOnly отсекает без документов",
  filterSuppliers(SUPPLIERS, { ...baseFilters, docsOnly: true }, ctx).every(
    (s) => s.docsReady,
  ),
);
check(
  "maxMinOrder отсекает дорогое",
  filterSuppliers(SUPPLIERS, { ...baseFilters, maxMinOrder: 50000 }, ctx).every(
    (s) => s.minOrderValue == null || s.minOrderValue <= 50000,
  ),
);
check(
  "текстовый поиск 'упаковка'",
  filterSuppliers(SUPPLIERS, baseFilters, { ...ctx, query: "упаковка" })
    .length > 0,
);
check(
  "исключение через -слово",
  filterSuppliers(SUPPLIERS, baseFilters, {
    ...ctx,
    query: "молоко -Казань",
  }).every((s) => !s.city.toLowerCase().includes("казань")),
);
check(
  "фильтр по источнику",
  filterSuppliers(SUPPLIERS, { ...baseFilters, sources: ["supl"] }, ctx).every(
    (s) => s.sourceId === "supl",
  ),
);

// 4. Экспорт
const csv = suppliersToCSV(scored.slice(0, 3));
check("CSV содержит шапку", csv.includes("Мин. заказ"));
check(
  "CSV имеет 4 строки",
  csv.split("\r\n").length === 4,
  `=${csv.split("\r\n").length}`,
);
check("CSV экранирует кириллицу без кавычек-артефактов", !csv.includes('""'));

// 5. Live-карточка: у записей из 2ГИС нет контактов, цен и сертификатов —
//    ни скоринг, ни фильтры, ни экспорт не должны на этом падать.
const live: Supplier = {
  id: "live-twogis-70000001038632801",
  name: "Данлеко, оптово-торговая компания",
  categories: ["dairy"],
  products: ["Молочные продукты"],
  city: "Казань",
  region: "ПФО",
  federal: false,
  address: "ул. Серова, 44 · почтовый индекс 420095",
  sourceId: "twogis",
  sourceUrl: "https://2gis.ru/kazan/firm/70000001038632801",
  certs: [],
  docsReady: false,
  delivery: {
    own: false,
    toWarehouse: false,
    terms: "условия поставки уточнить при контакте",
  },
  lastVerified: "2026-12-01",
  tags: ["live", "2ГИС", "Молочные продукты"],
};
const liveScored = scoreSupplier(live, weights, prefs);
check(
  "live-карточка скорингуется без NaN",
  Number.isFinite(liveScored.total) &&
    liveScored.total >= 0 &&
    liveScored.total <= 100,
  `=${liveScored.total}`,
);
check("live-карточка даёт 6 критериев", liveScored.parts.length === 6);
check(
  "live-карточка проходит фильтр по городу",
  filterSuppliers([live], { ...baseFilters, city: "Казань" }, ctx).length === 1,
);
check(
  "live-карточка находится поиском по названию",
  filterSuppliers([live], baseFilters, { ...ctx, query: "данлеко" }).length ===
    1,
);
const liveCsv = suppliersToCSV([liveScored]);
check(
  "CSV live-карточки без артефактов undefined",
  !liveCsv.includes("undefined"),
  liveCsv,
);
check(
  "блок контактов live-карточки честный",
  supplierContactsText(live).includes("телефон") ||
    supplierContactsText(live).includes("2gis"),
  supplierContactsText(live),
);

console.log(fails === 0 ? "\nALL PASSED" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
