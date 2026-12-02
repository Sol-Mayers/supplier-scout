// Доменная модель сервиса. Всё, что собирает парсер и что показывает UI.

export type CategoryId =
  | "dairy"
  | "meat"
  | "produce"
  | "bakery"
  | "frozen"
  | "grocery"
  | "sauces"
  | "beverages"
  | "semis"
  | "packaging";

export interface Category {
  id: CategoryId;
  title: string;
  short: string;
  emoji: string;
  examples: string[];
}

export interface SourceDef {
  id: string;
  title: string;
  kind: "cards" | "catalog" | "registry" | "marketplace";
  homepage: string;
  /** Что реально умеет адаптер этого источника в live-режиме. */
  extracts: string[];
  note: string;
}

export type CertId = "gost" | "trts" | "haccp" | "organic" | "halal" | "iso";

export interface Delivery {
  /** У поставщика есть собственный автопарк. */
  own: boolean;
  /** Доставка до склада/распределительного центра покупателя. */
  toWarehouse: boolean;
  terms: string;
  leadTimeDays?: number;
}

export interface Supplier {
  id: string;
  name: string;
  legalName?: string;
  inn?: string;
  categories: CategoryId[];
  products: string[];
  city: string;
  region: string;
  federal: boolean;
  phone?: string;
  email?: string;
  site?: string;
  address?: string;
  /** Источник, откуда взята запись — обязателен по ТЗ (показываем его в UI). */
  sourceId: string;
  sourceUrl: string;
  /** Минимальная сумма заказа, ₽. */
  minOrderValue?: number;
  /** Минимальная партия в натуральных единицах. */
  minOrderQty?: { value: number; unit: string };
  priceLevel?: 1 | 2 | 3 | 4;
  priceNote?: string;
  certs: CertId[];
  docsReady: boolean;
  delivery: Delivery;
  rating?: number;
  /** Дата последней проверки актуальности карточки источником. */
  lastVerified: string;
  description?: string;
  tags: string[];
}

export type StageId = "new" | "written" | "sample" | "agreed" | "rejected";

export interface Stage {
  id: StageId;
  title: string;
  hint: string;
}

/** Веса критериев решения — 0 (не важно) … 3 (критично). */
export interface Weights {
  geo: number;
  price: number;
  moq: number;
  logistics: number;
  docs: number;
  reliability: number;
}

export interface Filters {
  categories: CategoryId[];
  city: string;
  allowFederal: boolean;
  maxMinOrder: number | null;
  maxPriceLevel: number | null;
  certs: CertId[];
  ownFleetOnly: boolean;
  toWarehouseOnly: boolean;
  docsOnly: boolean;
  stages: StageId[];
  sources: string[];
}

export interface ScorePart {
  key: keyof Weights;
  label: string;
  weight: number;
  value: number;
}

export interface Scored {
  supplier: Supplier;
  total: number;
  parts: ScorePart[];
  reasons: string[];
  risks: string[];
}

export type Theme = "light" | "dark";
export type ViewMode = "cards" | "table";
export type SortKey =
  | "score"
  | "minOrderAsc"
  | "priceAsc"
  | "ratingDesc"
  | "verifiedDesc"
  | "nameAsc";

/** Всё, что живёт в localStorage — состояние менеджера, а не данные каталога. */
export interface PersistedState {
  filters: Filters;
  weights: Weights;
  query: string;
  city: string;
  compare: string[];
  shortlist: string[];
  stages: Record<string, StageId>;
  notes: Record<string, string>;
  theme: Theme;
  view: ViewMode;
  sort: SortKey;
  lastSync: string | null;
  /** Записи, добавленные результатом парсинга поверх базового снапшота. */
  discovered: Supplier[];
}

export type ParsePhase =
  | "start"
  | "fetch"
  | "dedupe"
  | "enrich"
  | "done"
  | "error";

export interface ParseEvent {
  sourceId: string;
  sourceTitle: string;
  phase: ParsePhase;
  found: number;
  message: string;
}

export interface SourceRun {
  id: string;
  title: string;
  status: "pending" | "running" | "ok" | "empty" | "error";
  found: number;
  ms: number;
  mode: "live" | "snapshot";
  /** Карточки, которые прогон принёс (live или снапшот). */
  records?: Supplier[];
  error?: string;
}
