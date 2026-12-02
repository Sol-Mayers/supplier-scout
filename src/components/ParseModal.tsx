import { useCallback, useEffect, useRef, useState } from "react";
import { SOURCES } from "../data/catalog";
import { runSource } from "../lib/parse";
import { useApp } from "../store/AppContext";
import type { SourceRun } from "../types";
import { Close, Refresh } from "./icons";

interface Row extends SourceRun {
  message?: string;
}

/**
 * Прогон источников. Карточки берутся из локального набора замоканных
 * поставщиков (src/data/suppliers.ts) — сетевых запросов к внешним API нет.
 */
export function ParseModal({ onClose }: { onClose: () => void }) {
  const { state, addDiscovered, patch } = useApp();
  const [rows, setRows] = useState<Row[]>([]);
  const [done, setDone] = useState(false);
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<{ added: number } | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  // Город и категория берутся из текущих фильтров — для подписи прогона.
  const city = state.filters.city || state.city || "";
  const category = state.filters.categories[0] ?? null;
  const total = SOURCES.length;

  useEffect(() => () => controllerRef.current?.abort(), []);

  const start = useCallback(async () => {
    setDone(false);
    setRunning(true);
    setRows(
      SOURCES.map((s) => ({
        id: s.id,
        title: s.title,
        status: "pending",
        found: 0,
        ms: 0,
        mode: "snapshot",
        records: [],
      })),
    );

    controllerRef.current = new AbortController();
    const sig = controllerRef.current.signal;
    let added = 0;

    for (const src of SOURCES) {
      if (sig.aborted) break;
      setRows((prev) =>
        prev.map((r) => (r.id === src.id ? { ...r, status: "running" } : r)),
      );

      const run = await runSource(src.id, sig, {
        city: city || "Москва",
        category,
        limit: 12,
      });

      if (run.records && run.records.length > 0) {
        addDiscovered(run.records);
        added += run.records.length;
      }

      setRows((prev) =>
        prev.map((r) =>
          r.id === src.id
            ? {
                ...r,
                status:
                  run.status === "error"
                    ? "error"
                    : run.found > 0
                      ? "ok"
                      : "empty",
                found: run.found,
                ms: run.ms,
                mode: run.mode,
                message: run.error,
              }
            : r,
        ),
      );
    }

    if (!sig.aborted) {
      patch({ lastSync: new Date().toISOString() });
    }
    setRunning(false);
    setDone(true);
    setSummary({ added });
  }, [addDiscovered, category, city, patch]);

  const stop = useCallback(() => {
    controllerRef.current?.abort();
    setRunning(false);
    setDone(true);
  }, []);

  const finished = rows.filter(
    (r) => r.status === "ok" || r.status === "empty" || r.status === "error",
  ).length;

  return (
    <div className="modal-bg" onClick={onClose}>
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 560 }}
      >
        <div className="modal-head">
          <div className="modal-title">
            <Refresh size={16} /> Поиск новых поставщиков
          </div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <Close size={18} />
          </button>
        </div>

        <div className="parser-banner off">
          <b>Локальные данные.</b> Карточки берутся из замоканных поставщиков
          (src/data/suppliers.ts), без запросов к внешним API.
          {city && (
            <>
              {" "}
              Город в прогоне: <b>{city || "Москва"}</b>
            </>
          )}
          {category && (
            <>
              {" "}
              · категория <b>{category}</b>
            </>
          )}
        </div>

        <div
          style={{ display: "flex", gap: ".5rem", margin: "0.75rem 0 1rem" }}
        >
          {!running && (
            <button className="btn btn-primary" onClick={start}>
              <Refresh size={14} />
              {done
                ? "Запустить ещё раз"
                : `Запустить поиск (${total} источников)`}
            </button>
          )}
          {running && (
            <button className="btn btn-danger" onClick={stop}>
              Остановить
            </button>
          )}
          {done && !running && (
            <button className="btn" onClick={onClose}>
              Готово
            </button>
          )}
        </div>

        {rows.map((r) => (
          <div key={r.id} className="source-run">
            <div className="source-run-head">
              <span className="source-run-title">{r.title}</span>
              <span className={`source-run-badge ${r.status}`}>
                {statusLabel(r.status)}
                {r.status === "ok" ? `: ${r.found}` : ""}
              </span>
            </div>
            {r.status === "running" && (
              <div className="source-run-progress">
                <div className="progress-bar" style={{ height: 4 }}>
                  <div className="progress-fill indeterminate" />
                </div>
                <span className="hint">опрашиваем источник…</span>
              </div>
            )}
            {(r.status === "ok" ||
              r.status === "empty" ||
              r.status === "error") && (
              <>
                <div className="source-run-stats">
                  <span>
                    режим: <b className="mode-snap">локальные данные</b>
                  </span>
                  {r.ms > 0 && <span>{r.ms} мс</span>}
                </div>
                {r.message && <div className="hint">{r.message}</div>}
              </>
            )}
          </div>
        ))}

        {done && summary && (
          <div className="parse-summary">
            <span>
              Обработано источников: {finished}/{total}
            </span>
            <span>
              Добавлено карточек: <b>{summary.added}</b>{" "}
              {summary.added === 0 && "(все уже были в списке)"}
            </span>
            <span className="hint">
              Все карточки — из локального набора поставщиков; живых запросов к
              внешним API нет.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function statusLabel(status: SourceRun["status"]): string {
  switch (status) {
    case "running":
      return "поиск";
    case "ok":
      return "найдено";
    case "empty":
      return "пусто";
    case "error":
      return "ошибка";
    default:
      return "ожидание";
  }
}
