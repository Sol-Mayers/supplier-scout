import type { SourceRun, Supplier } from "../types";
import { SOURCES } from "../data/catalog";
import { DISCOVERED, SUPPLIERS } from "../data/suppliers";

/**
 * Протокол обмена с live-парсером (scripts/parse-server.js).
 *
 * Фронтенд всегда сначала пробует live: GET /api/parse?source=…&city=…&category=…
 *  - сервер поднят и ключ задан → реально свежие карточки, mode = "live";
 *  - сервера нет / источник не подключён → mode = "snapshot", берём
 *    предсобранный набор, чтобы прототип оставался рабочим офлайн.
 * Режим честно показывается в UI — никаких выдуманных «живых» данных.
 */
export interface ParseResponse {
  status: "ok" | "unavailable" | "error";
  mode?: "live" | "snapshot";
  sourceId: string;
  records: Supplier[];
  total?: number;
  message?: string;
  error?: string;
}

export interface RunOptions {
  /** Город из фильтров — иначе парсер не знает, где искать. */
  city: string;
  /** Категория из фильтров: даёт точный поиск по рубрике 2ГИС. */
  category?: string | null;
  limit?: number;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Пинг парсера: поднят ли сервер и есть ли у него ключ. */
export async function probeParser(): Promise<{
  online: boolean;
  hasKey: boolean;
  note?: string;
}> {
  try {
    const res = await fetch("/api/status", {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return { online: false, hasKey: false };
    const data = (await res.json()) as { hasKey?: boolean; note?: string };
    return { online: true, hasKey: Boolean(data.hasKey), note: data.note };
  } catch {
    return { online: false, hasKey: false };
  }
}

async function fetchLive(
  sourceId: string,
  opts: RunOptions,
  signal: AbortSignal,
): Promise<ParseResponse | null> {
  const params = new URLSearchParams({ source: sourceId });
  if (opts.city) params.set("city", opts.city);
  if (opts.category) params.set("category", opts.category);
  if (opts.limit) params.set("limit", String(opts.limit));

  try {
    const res = await fetch(`/api/parse?${params.toString()}`, {
      signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ParseResponse>;
    if (!Array.isArray(data.records)) return null;
    // "unavailable" = источник жив, но адаптера нет → отдаём управление снапшоту
    if (data.status === "unavailable") return null;
    // "error" = источник отвечал, но вернул ошибку (квота, неверный ключ, сеть).
    // Подменять её снапшотом нельзя — пользователь должен видеть правду.
    if (data.status === "error") {
      return {
        status: "error",
        mode: "live",
        sourceId,
        records: [],
        message: data.error ?? data.message ?? "источник вернул ошибку",
      };
    }
    return {
      status: "ok",
      mode: data.mode ?? "live",
      sourceId,
      records: data.records as Supplier[],
      total: data.total,
      message: data.message,
    };
  } catch {
    return null; // сервер не поднят или сеть недоступна
  }
}

/** Прогон одного источника: live-попытка → снапшот. */
export async function runSource(
  sourceId: string,
  signal: AbortSignal,
  opts: RunOptions,
): Promise<SourceRun> {
  const meta = SOURCES.find((s) => s.id === sourceId);
  const title = meta?.title ?? sourceId;
  const started = performance.now();

  const live = await fetchLive(sourceId, opts, signal);
  if (live) {
    const ms = Math.round(performance.now() - started);
    if (live.status === "error") {
      return {
        id: sourceId,
        title,
        status: "error",
        found: 0,
        ms,
        mode: "live",
        records: [],
        error: live.message,
      };
    }
    return {
      id: sourceId,
      title,
      status: live.records.length > 0 ? "ok" : "empty",
      found: live.records.length,
      ms,
      mode: "live",
      records: live.records,
      error: live.message,
    };
  }

  // Снапшот: имитируем задержку адаптера, чтобы прогресс был осмысленным.
  await sleep(300 + Math.random() * 400);
  if (signal.aborted) {
    return {
      id: sourceId,
      title,
      status: "error",
      found: 0,
      ms: 0,
      mode: "snapshot",
      records: [],
      error: "Остановлено пользователем",
    };
  }

  const records = DISCOVERED.filter((r) => r.sourceId === sourceId);
  const base = SUPPLIERS.filter((r) => r.sourceId === sourceId);
  const merged = [...records, ...base.slice(0, 1)];

  return {
    id: sourceId,
    title,
    status: merged.length > 0 ? "ok" : "empty",
    found: merged.length,
    ms: Math.round(performance.now() - started),
    mode: "snapshot",
    records: merged,
    error: opts.city
      ? `Снапшот (live-сервер недоступен), город «${opts.city}» не учтён`
      : undefined,
  };
}

/** Источники, которые имеет смысл гонять в прогоне. */
export const PARSE_SOURCES = SOURCES.filter((s) => s.kind !== "registry").map(
  (s) => s.id,
);
