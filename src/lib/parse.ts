import type { SourceRun, Supplier } from "../types";
import { SOURCES } from "../data/catalog";
import { DISCOVERED } from "../data/suppliers";

/**
 * Прогон источников на локальных (замоканных) данных.
 *
 * Товары берутся только из предсобранных карточек src/data/suppliers.ts —
 * пула DISCOVERED, который изображает «найденное» при опросе источника.
 * Сетевых запросов к внешним API нет: приложение работает офлайн и показывает
 * ровно тот набор, что лежит в данных.
 */
export interface RunOptions {
  /** Город из фильтров — используется только для подписи прогона. */
  city?: string;
  /** Категория из фильтров. */
  category?: string | null;
  limit?: number;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Карточки этого источника из замоканных данных.
 *
 * Только пул DISCOVERED: карточки SUPPLIERS уже лежат в базовом каталоге, и
 * отдать любую из них как «найденную прогоном» — значит получить тот же id
 * дважды (дубль в списке и в React-ключах).
 */
function snapshotRecords(sourceId: string): Supplier[] {
  return DISCOVERED.filter((r) => r.sourceId === sourceId);
}

/** Прогон одного источника: имитируем задержку адаптера и отдаём снапшот. */
export async function runSource(
  sourceId: string,
  signal: AbortSignal,
  opts: RunOptions = {},
): Promise<SourceRun> {
  const meta = SOURCES.find((s) => s.id === sourceId);
  const title = meta?.title ?? sourceId;
  const started = performance.now();

  // Имитируем задержку адаптера, чтобы прогресс по источникам был осмысленным.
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

  const records = snapshotRecords(sourceId);
  return {
    id: sourceId,
    title,
    status: records.length > 0 ? "ok" : "empty",
    found: records.length,
    ms: Math.round(performance.now() - started),
    mode: "snapshot",
    records,
    error: opts.city
      ? `Локальные данные: город «${opts.city}» в прогоне не учитывается`
      : undefined,
  };
}

/** Источники, которые имеет смысл гонять в прогоне. */
export const PARSE_SOURCES = SOURCES.filter((s) => s.kind !== "registry").map(
  (s) => s.id,
);
