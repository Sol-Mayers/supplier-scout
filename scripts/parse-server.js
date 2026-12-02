#!/usr/bin/env node
/**
 * Live-парсер источников для Supplier Scout.
 *
 *   node scripts/parse-server.js         → http://127.0.0.1:8787
 *
 *   GET /api/status                                → есть ли ключ, что доступно
 *   GET /api/parse?source=twogis&city=Казань&category=dairy&limit=20
 *
 * Ключ берётся из .env (TWOGIS_API_KEY) либо из переменной окружения.
 * В браузер ключ не попадает: vite проксирует /api на этот процесс.
 *
 * Ограничение тарифа: базовый ключ Catalog API 3.0 отдаёт название, адрес,
 * город, рубрики и id карточки, но НЕ отдаёт телефоны, e-mail, сайты, рейтинги,
 * отзывы и ИНН — они закрыты расширенным доступом. Поэтому у live-карточек
 * контакты пустые, а в UI стоит метка «live 2ГИС» со ссылкой на первоисточник.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";

const PORT = 8787;
const ENV = loadEnv();
const API_KEY = ENV.TWOGIS_API_KEY || "";
const RADIUS = ENV.TWOGIS_RADIUS || "30000";
const DEFAULT_LIMIT = Number(ENV.TWOGIS_LIMIT || 20);
const BASE = "https://catalog.api.2gis.com/3.0";

/** rubricIds — проверенные идентификаторы рубрик каталога 2ГИС (чистая выдача). */
const CATEGORY_QUERY = {
  dairy: { q: "молочные продукты опт", rubricIds: ["557", "935"] },
  meat: { q: "мясо опт поставщик", rubricIds: ["562", "4480"] },
  produce: { q: "овощи фрукты опт база", rubricIds: ["564"] },
  bakery: { q: "хлеб кондитерские изделия производство", rubricIds: ["363"] },
  frozen: { q: "замороженные продукты опт", rubricIds: [] },
  grocery: { q: "бакалея крупы макароны опт", rubricIds: ["3231"] },
  sauces: { q: "масло соусы специи опт", rubricIds: ["501"] },
  beverages: { q: "вода напитки сок опт", rubricIds: [] },
  semis: { q: "полуфабрикаты готовая еда производство", rubricIds: ["561"] },
  packaging: { q: "упаковка тара опт", rubricIds: [] },
};

const CITIES = [
  "Москва",
  "Санкт-Петербург",
  "Казань",
  "Екатеринбург",
  "Новосибирск",
  "Краснодар",
];

const REGION_OF_CITY = {
  Москва: "ЦФО",
  "Санкт-Петербург": "СЗФО",
  Казань: "ПФО",
  Екатеринбург: "УФО",
  Новосибирск: "СФО",
  Краснодар: "ЮФО",
};

// items.phones / emails / urls игнорируются базовым ключом, но начинают
// отдавать данные при расширенном доступе — держим их в запросе заранее.
const FIELDS = [
  "items.address",
  "items.rubrics",
  "items.rating",
  "items.reviews_info",
  "items.category",
  "items.phones",
  "items.emails",
  "items.urls",
  "items.links",
].join(",");

/** Организация может приходить как сама, так и филиалом (`branch`). */
const ORG_TYPES = new Set(["organization", "branch"]);

const geoCache = new Map();

/* ------------------------------- 2GIS ---------------------------------- */

async function apiGet(pathname, params) {
  const url = new URL(BASE + pathname);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  url.searchParams.set("key", API_KEY);
  url.searchParams.set("locale", "ru_RU");

  const res = await fetch(url, {
    headers: { "User-Agent": "supplier-scout/0.1" },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${res.status}: не-JSON ответ от 2ГИС`);
  }
  if (json.meta?.code !== 200) {
    const err = json.meta?.error;
    const detail =
      typeof err === "string"
        ? err
        : (err?.items ?? [err?.exception_class]).filter(Boolean).join(", ");
    throw new Error(`2ГИС HTTP ${json.meta?.code}: ${detail || "unknown"}`);
  }
  return json;
}

/** Координаты города. Без fields=items.point геокодер точку не возвращает. */
async function geocodeCity(name) {
  const cached = geoCache.get(name);
  if (cached) return cached;
  const json = await apiGet("/items/geocode", {
    q: name,
    fields: "items.point,items.location",
  });
  // Города приходят с type = "adm_div", поэтому фильтр по типу здесь только
  // ломает поиск — берём первую запись с координатами.
  const items = json.result.items ?? [];
  const city = items.find((item) => item.point) ?? items[0];
  if (!city?.point) throw new Error(`Город «${name}» не найден`);
  const value = {
    name: city.name ?? name,
    lon: city.point.lon,
    lat: city.point.lat,
  };
  geoCache.set(name, value);
  return value;
}

/**
 * Контакты базовый ключ не отдаёт. Если подключён расширенный доступ —
 * подхватываем автоматически, чтобы не переписывать адаптер.
 */
function pickContacts(item) {
  const phone =
    item.phones?.[0]?.number ??
    item.contacts?.find((c) => c.text_type === "PHONE" || c.type === "phone")
      ?.value ??
    null;
  const email =
    item.emails?.[0]?.email ??
    item.contacts?.find((c) => c.text_type === "EMAIL" || c.type === "email")
      ?.value ??
    null;
  const site =
    item.urls?.find((u) => u.type === "web")?.url ??
    item.urls?.[0]?.url ??
    null;
  return {
    phone: phone ?? undefined,
    email: email ?? undefined,
    site: site ?? undefined,
  };
}

const TRANSLIT = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

function translit(value) {
  return value
    .toLowerCase()
    .split("")
    .map((ch) => (ch in TRANSLIT ? TRANSLIT[ch] : ch))
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalize(item, city, category) {
  const components = item.address?.components ?? [];
  // Город 2ГИС кладёт в компонент location (comment) либо city (name),
  // а адрес — одним компонентом street_number.
  const geoCity =
    components.find((c) => c.type === "city")?.name ??
    components.find((c) => c.type === "location")?.comment ??
    city;
  const streetNumber = components.find((c) => c.type === "street_number");
  const address = [
    [streetNumber?.street, streetNumber?.number].filter(Boolean).join(", "),
    item.address?.postcode ? `почтовый индекс ${item.address.postcode}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const rubrics = item.rubrics ?? [];
  const slug = translit(geoCity || city).replace(/-/g, "");
  const { phone, email, site } = pickContacts(item);

  return {
    id: `live-twogis-${item.id}`,
    name: item.name,
    legalName: undefined,
    inn: undefined,
    categories: [category],
    products: rubrics.slice(0, 3).map((r) => r.name),
    city: geoCity,
    region: REGION_OF_CITY[geoCity] ?? REGION_OF_CITY[city] ?? geoCity,
    federal: false,
    phone,
    email,
    site,
    address: address || undefined,
    sourceId: "twogis",
    sourceUrl: slug
      ? `https://2gis.ru/${slug}/firm/${item.id}`
      : `https://catalog.api.2gis.com/3.0/items/${item.id}`,
    minOrderValue: undefined,
    minOrderQty: undefined,
    priceLevel: undefined,
    priceNote: undefined,
    certs: [],
    docsReady: false,
    delivery: {
      own: false,
      toWarehouse: false,
      terms: "условия поставки уточнить при контакте",
    },
    rating: item.rating?.value ?? undefined,
    lastVerified: new Date().toISOString().slice(0, 10),
    description: rubrics.map((r) => r.name).join(", ") || undefined,
    tags: ["live", "2ГИС", ...rubrics.slice(0, 2).map((r) => r.name)],
  };
}

/**
 * Сначала ищем по рубрике (точность выше), при пустом результате — по тексту.
 * limit для rubric_id API игнорирует, поэтому обрезаем сами.
 */
async function parseTwogis({ city, category, limit }) {
  const geo = await geocodeCity(city);
  const conf = CATEGORY_QUERY[category] ?? { q: category, rubricIds: [] };
  const base = {
    location: `${geo.lon},${geo.lat}`,
    radius: RADIUS,
    fields: FIELDS,
  };

  let items = [];
  let strategy = "rubric";
  for (const rubricId of conf.rubricIds) {
    const json = await apiGet("/items", {
      rubric_id: rubricId,
      sort_by_distance: 1,
      limit: "60",
      ...base,
    });
    items = items.concat(json.result?.items ?? []);
  }
  if (!items.length) {
    strategy = "query";
    const json = await apiGet("/items", {
      q: conf.q,
      sort_by_rating: 1,
      limit: String(Math.min(limit, 30)),
      ...base,
    });
    items = json.result?.items ?? [];
  }

  const seen = new Set();
  const names = new Set();
  const records = [];
  for (const item of items) {
    // Организация или её филиал; прочее (дома, улицы, города) не берём.
    if (!ORG_TYPES.has(item.type) || seen.has(item.id)) continue;
    // Сети представлены филиалами с одинаковым названием — достаточно одной точки.
    if (names.has(item.name)) continue;
    seen.add(item.id);
    names.add(item.name);
    records.push(normalize(item, geo.name, category));
    if (records.length >= limit) break;
  }

  return {
    records,
    total: items.length,
    city: geo.name,
    point: `${geo.lon.toFixed(4)},${geo.lat.toFixed(4)}`,
    strategy,
    mode: "live",
  };
}

/* ------------------------------- HTTP ---------------------------------- */

function loadEnv() {
  const env = {};
  for (const file of [".env", ".env.local"]) {
    const abs = path.resolve(process.cwd(), file);
    if (!fs.existsSync(abs)) continue;
    for (const raw of fs.readFileSync(abs, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq < 0) continue;
      const key = line.slice(0, eq).trim();
      const value = line
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (value) env[key] = value;
    }
  }
  return { ...env, ...process.env };
}

function send(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");

  if (url.pathname === "/api/status") {
    return send(res, 200, {
      hasKey: Boolean(API_KEY),
      keyMasked: API_KEY
        ? `${API_KEY.slice(0, 4)}…${API_KEY.slice(-4)}`
        : "не задан",
      radius: Number(RADIUS),
      defaultLimit: DEFAULT_LIMIT,
      cities: CITIES,
      categories: Object.keys(CATEGORY_QUERY),
      note: API_KEY
        ? "ключ загружен, live-режим доступен"
        : "задайте TWOGIS_API_KEY в .env и перезапустите парсер",
    });
  }

  if (url.pathname !== "/api/parse") {
    return send(res, 404, { error: "not found" });
  }

  const source = url.searchParams.get("source") ?? "twogis";
  const city = url.searchParams.get("city") || "Москва";
  const category = url.searchParams.get("category") || "grocery";
  const limit = Math.min(
    50,
    Math.max(1, Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT)),
  );

  if (source !== "twogis") {
    return send(res, 200, {
      source,
      status: "unavailable",
      message: "Адаптер не реализован в этом прототипе — отдаём снапшот",
      records: [],
    });
  }
  if (!API_KEY) {
    return send(res, 200, {
      source,
      status: "error",
      error:
        "TWOGIS_API_KEY не задан. Укажите его в .env и перезапустите парсер.",
      records: [],
    });
  }

  const started = Date.now();
  try {
    const out = await parseTwogis({ city, category, limit });
    console.log(
      `[parse] twogis ${city}/${category} → ${out.records.length} из ${out.total} (${out.strategy}) ${Date.now() - started}ms`,
    );
    return send(res, 200, {
      ...out,
      source,
      status: "ok",
      message: `2ГИС: ${out.records.length} организаций из ${out.total} найдено (${out.strategy})`,
      ms: Date.now() - started,
    });
  } catch (err) {
    const message = String(err?.message ?? err);
    console.error(`[parse] twogis ${city}/${category} ошибка:`, message);
    return send(res, 200, {
      source,
      status: "error",
      error: message,
      records: [],
      ms: Date.now() - started,
    });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`parse-server: http://127.0.0.1:${PORT}`);
  console.log(
    `ключ 2ГИС: ${API_KEY ? `загружен (${API_KEY.slice(0, 4)}…)` : "НЕ ЗАДАН (.env)"} · радиус ${RADIUS} м`,
  );
});
