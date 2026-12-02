import type { Filters, PersistedState, Weights } from "../types";

const STORAGE_KEY = "sup-scout:v1";

export const DEFAULT_WEIGHTS: Weights = {
  geo: 2,
  price: 2,
  moq: 2,
  logistics: 1,
  docs: 2,
  reliability: 1,
};

export const DEFAULT_FILTERS: Filters = {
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

export function defaultState(): PersistedState {
  return {
    filters: { ...DEFAULT_FILTERS },
    weights: { ...DEFAULT_WEIGHTS },
    query: "",
    city: "",
    compare: [],
    shortlist: [],
    stages: {},
    notes: {},
    theme: "light",
    view: "cards",
    sort: "score",
    lastSync: null,
    discovered: [],
  };
}

/**
 * Читаем состояние менеджера из localStorage.
 * Сохраняем только рабочие заметки и настройки — каталог поставщиков живёт в коде/парсере.
 */
export function loadState(): PersistedState {
  const base = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...base,
      ...parsed,
      filters: { ...base.filters, ...(parsed.filters ?? {}) },
      weights: { ...base.weights, ...(parsed.weights ?? {}) },
    };
  } catch {
    return base;
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // переполнение quota или приватный режим — молча игнорируем
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* noop */
  }
}
