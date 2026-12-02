import type {
  CategoryId,
  CertId,
  Filters,
  Scored,
  ScorePart,
  SortKey,
  StageId,
  Supplier,
  Weights,
} from "../types";
import { CATEGORY_MAP, CERT_MAP, REGION_OF_CITY, SOURCE_MAP } from "../data/catalog";
import { freshnessFactor } from "./format";

/** Параметры решения, из которых считается «с кем связаться». */
export interface ScorePrefs {
  city: string;
  maxMinOrder: number | null;
  maxPriceLevel: number | null;
  requireDocs: boolean;
  requiredCerts: CertId[];
}

export const WEIGHT_META: { key: keyof Weights; label: string; hint: string }[] = [
  { key: "geo", label: "География", hint: "город, регион или готовность возить по РФ" },
  { key: "price", label: "Цена", hint: "попадание в нужный ценовой уровень" },
  { key: "moq", label: "Минимальная партия", hint: "влезает ли вход в ваш бюджет" },
  { key: "logistics", label: "Логистика", hint: "свой транспорт, доставка до склада, срок" },
  { key: "docs", label: "Документы", hint: "декларации, ГОСТ, ХАССП" },
  { key: "reliability", label: "Надёжность", hint: "рейтинг и свежесть данных из источника" },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function geoScore(s: Supplier, city: string): number {
  const targetRegion = city ? REGION_OF_CITY[city] : undefined;
  if (city && s.city === city) return 1;
  if (s.federal) return 0.88;
  if (targetRegion && s.region === targetRegion) return 0.78;
  if (!city) return 0.7;
  return 0.22;
}

function priceScore(s: Supplier, maxLevel: number | null): number {
  if (!s.priceLevel) return 0.45; // нет данных о цене
  if (maxLevel == null) return 0.7;
  if (s.priceLevel <= maxLevel) return 1 - (maxLevel - s.priceLevel) * 0.06;
  return clamp01(1 - (s.priceLevel - maxLevel) * 0.38);
}

function moqScore(s: Supplier, maxMinOrder: number | null): number {
  if (maxMinOrder == null) return s.minOrderValue ? 0.75 : 0.5;
  if (!s.minOrderValue) return 0.4;
  if (s.minOrderValue <= maxMinOrder) return 1;
  return clamp01(maxMinOrder / s.minOrderValue);
}

function logisticsScore(s: Supplier): number {
  const { own, toWarehouse, leadTimeDays } = s.delivery;
  let value = 0.15;
  if (own) value += 0.32;
  if (toWarehouse) value += 0.24;
  if (leadTimeDays == null) value += 0.05;
  else if (leadTimeDays <= 1) value += 0.29;
  else if (leadTimeDays <= 3) value += 0.24;
  else if (leadTimeDays <= 7) value += 0.15;
  else if (leadTimeDays <= 12) value += 0.07;
  return clamp01(value);
}

function docsScore(s: Supplier, requireDocs: boolean, requiredCerts: CertId[]): number {
  let value = 0.2;
  if (s.docsReady) value += 0.4;
  value += Math.min(s.certs.length, 3) * 0.13;
  if (requiredCerts.length > 0) {
    const covered = requiredCerts.filter((c) => s.certs.includes(c)).length;
    value = value * 0.45 + (covered / requiredCerts.length) * 0.55;
  }
  if (requireDocs && !s.docsReady) value = Math.min(value, 0.18);
  return clamp01(value);
}

function reliabilityScore(s: Supplier): number {
  const rating = s.rating != null ? (s.rating - 1) / 4 : 0.55;
  return clamp01(rating * 0.55 + freshnessFactor(s.lastVerified) * 0.45);
}

export function scoreSupplier(s: Supplier, weights: Weights, prefs: ScorePrefs): Scored {
  const raw: Record<keyof Weights, number> = {
    geo: geoScore(s, prefs.city),
    price: priceScore(s, prefs.maxPriceLevel),
    moq: moqScore(s, prefs.maxMinOrder),
    logistics: logisticsScore(s),
    docs: docsScore(s, prefs.requireDocs, prefs.requiredCerts),
    reliability: reliabilityScore(s),
  };

  const sumWeight = WEIGHT_META.reduce((acc, w) => acc + weights[w.key], 0);
  const acc = WEIGHT_META.reduce(
    (a, w) => a + weights[w.key] * raw[w.key],
    0,
  );
  const total = sumWeight > 0 ? (acc / sumWeight) * 100 : 55;

  const parts: ScorePart[] = WEIGHT_META.map((w) => ({
    key: w.key,
    label: w.label,
    weight: weights[w.key],
    value: Math.round(raw[w.key] * 100),
  }));

  const reasons: string[] = [];
  const risks: string[] = [];

  if (prefs.city && s.city === prefs.city) reasons.push(`Офис/склад в городе ${s.city}`);
  else if (s.federal) reasons.push("Работает по всей России");
  else if (REGION_OF_CITY[prefs.city] === s.region) reasons.push(`Работает в регионе ${s.region}`);

  if (s.minOrderValue != null && prefs.maxMinOrder != null && s.minOrderValue <= prefs.maxMinOrder)
    reasons.push("Вход по партии вписывается в бюджет");
  if (s.minOrderValue != null && prefs.maxMinOrder != null && s.minOrderValue > prefs.maxMinOrder)
    risks.push(`Минимальная партия выше бюджета (~${Math.round(s.minOrderValue / prefs.maxMinOrder)}×)`);

  if (s.delivery.own) reasons.push("Свой автопарк");
  if (s.delivery.toWarehouse) reasons.push("Доставка до склада покупателя");
  if ((s.delivery.leadTimeDays ?? 99) > 7) risks.push(`Долечка: ${s.delivery.leadTimeDays} дн.`);
  if (!s.delivery.own && !s.delivery.toWarehouse) risks.push("Логистику нужно организовывать самому");

  if (s.docsReady && s.certs.length > 0) reasons.push(`Документы: ${s.certs.map((c) => CERT_MAP[c]).join(", ")}`);
  if (!s.docsReady) risks.push("Пакет документов не подтверждён");
  if (requiredMissing(s, prefs.requiredCerts).length > 0)
    risks.push(`Нет: ${requiredMissing(s, prefs.requiredCerts).map((c) => CERT_MAP[c]).join(", ")}`);

  if (s.rating != null && s.rating >= 4.5) reasons.push(`Высокая оценка ${s.rating.toFixed(1)}`);
  if (freshnessFactor(s.lastVerified) <= 0.35) risks.push("Давно не подтверждались данные — позвонить и сверить");
  if (!s.email && !s.phone) risks.push("Нет прямых контактов — источник только сайт");

  return { supplier: s, total: Math.round(total), parts, reasons, risks };
}

function requiredMissing(s: Supplier, required: CertId[]): CertId[] {
  return required.filter((c) => !s.certs.includes(c));
}

/** Полный текст поиска: название, товары, категория, город, теги. */
function matchesQuery(s: Supplier, q: string): boolean {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  // «-слово» исключает
  const terms = needle.split(/\s+/).filter(Boolean);
  return terms.every((term) => {
    if (term.startsWith("-")) {
      const neg = term.slice(1);
      return !haystack(s).includes(neg);
    }
    return haystack(s).includes(term);
  });
}

let haystackCache = new WeakMap<Supplier, string>();
function haystack(s: Supplier): string {
  const cached = haystackCache.get(s);
  if (cached) return cached;
  const cats = s.categories.map((c) => CATEGORY_MAP[c]?.title ?? c).join(" ");
  const src = SOURCE_MAP[s.sourceId]?.title ?? "";
  const text = [s.name, s.legalName ?? "", s.city, s.region, cats, s.products.join(" "), s.tags.join(" "), s.description ?? "", src, s.inn ?? ""]
    .join(" ")
    .toLowerCase();
  haystackCache.set(s, text);
  return text;
}

export interface FilterContext {
  stages: Record<string, StageId>;
  query: string;
  city: string;
}

export function filterSuppliers(
  suppliers: Supplier[],
  filters: Filters,
  ctx: FilterContext,
): Supplier[] {
  return suppliers.filter((s) => {
    if (filters.categories.length > 0 && !s.categories.some((c) => filters.categories.includes(c)))
      return false;
    if (ctx.query && !matchesQuery(s, ctx.query)) return false;
    if (filters.city) {
      const sameCity = s.city === filters.city;
      const sameRegion = REGION_OF_CITY[filters.city] === s.region;
      const federalOk = filters.allowFederal && s.federal;
      if (!sameCity && !sameRegion && !federalOk) return false;
    }
    if (filters.maxMinOrder != null && s.minOrderValue != null && s.minOrderValue > filters.maxMinOrder)
      return false;
    if (filters.maxPriceLevel != null && s.priceLevel != null && s.priceLevel > filters.maxPriceLevel)
      return false;
    if (filters.certs.length > 0 && !filters.certs.every((c) => s.certs.includes(c))) return false;
    if (filters.docsOnly && !s.docsReady) return false;
    if (filters.ownFleetOnly && !s.delivery.own) return false;
    if (filters.toWarehouseOnly && !s.delivery.toWarehouse) return false;
    if (filters.sources.length > 0 && !filters.sources.includes(s.sourceId)) return false;
    if (filters.stages.length > 0) {
      const stage = ctx.stages[s.id] ?? "new";
      if (!filters.stages.includes(stage)) return false;
    }
    return true;
  });
}

export function sortScored(list: Scored[], sort: SortKey): Scored[] {
  const out = [...list];
  switch (sort) {
    case "score":
      out.sort((a, b) => b.total - a.total || a.supplier.name.localeCompare(b.supplier.name, "ru"));
      break;
    case "minOrderAsc":
      out.sort((a, b) => (a.supplier.minOrderValue ?? Infinity) - (b.supplier.minOrderValue ?? Infinity));
      break;
    case "priceAsc":
      out.sort((a, b) => (a.supplier.priceLevel ?? 9) - (b.supplier.priceLevel ?? 9));
      break;
    case "ratingDesc":
      out.sort((a, b) => (b.supplier.rating ?? 0) - (a.supplier.rating ?? 0));
      break;
    case "verifiedDesc":
      out.sort((a, b) => b.supplier.lastVerified.localeCompare(a.supplier.lastVerified));
      break;
    case "nameAsc":
      out.sort((a, b) => a.supplier.name.localeCompare(b.supplier.name, "ru"));
      break;
  }
  return out;
}

/** Сколько категорий покрыто — используется в подсказках и статистике. */
export function coveredCategories(suppliers: Supplier[]): CategoryId[] {
  const set = new Set<CategoryId>();
  suppliers.forEach((s) => s.categories.forEach((c) => set.add(c)));
  return Array.from(set);
}

export function scoreTone(total: number): "high" | "mid" | "low" {
  if (total >= 75) return "high";
  if (total >= 55) return "mid";
  return "low";
}

export function scoreLabel(total: number): string {
  const tone = scoreTone(total);
  if (tone === "high") return "Стоит написать первым";
  if (tone === "mid") return "Средний кандидат";
  return "Низкий приоритет";
}
