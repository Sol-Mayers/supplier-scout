import { useCallback, useEffect, useState } from "react";
import { CompareModal } from "./components/CompareModal";
import { DetailsPanel } from "./components/DetailsPanel";
import { ParseModal } from "./components/ParseModal";
import { ResultsTable } from "./components/ResultsTable";
import { Sidebar } from "./components/Sidebar";
import { SupplierCard } from "./components/SupplierCard";
import { EmptyState } from "./components/ui";
import {
  Close,
  Copy,
  Download,
  Grid,
  Moon,
  Refresh,
  Rows,
  Scale,
  Search,
  Sun,
} from "./components/icons";
import {
  copyText,
  downloadText,
  shortlistText,
  suppliersToCSV,
} from "./lib/export";
import { plural } from "./lib/format";
import { useApp } from "./store/AppContext";
import type { Scored, SortKey } from "./types";

export function App() {
  const { state, scored, patch, setFilter, toggleCompare, setQuery } = useApp();
  const [selected, setSelected] = useState<Scored | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [showParse, setShowParse] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(state.query);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setQuery(searchInput), 350);
    return () => clearTimeout(t);
  }, [searchInput, setQuery]);

  // Toast helper
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Keyboard shortcut: "/" focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        )
      ) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>(".search-wrap input")?.focus();
      }
      if (e.key === "Escape") {
        setSelected(null);
        setShowCompare(false);
        setShowParse(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const compareRows = scored.filter((r) =>
    state.compare.includes(r.supplier.id),
  );
  const shortlistRows = scored.filter((r) =>
    state.shortlist.includes(r.supplier.id),
  );
  const topPick = scored[0];

  const totalFound = scored.length;
  const avgScore =
    totalFound > 0
      ? Math.round(scored.reduce((a, r) => a + r.total, 0) / totalFound)
      : 0;
  const highCount = scored.filter((r) => r.total >= 75).length;

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="brand">
          <div className="logo">S</div>
          <div>
            <div className="brand-name">Supplier Scout</div>
            <div className="brand-sub">Поиск и сравнение поставщиков food</div>
          </div>
        </div>

        <div className="search-wrap">
          <span className="search-icon">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Товар, категория, город, ИНН…  (нажмите / для фокуса)"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <button
              className="search-clear"
              onClick={() => setSearchInput("")}
              aria-label="Очистить поиск"
            >
              <Close size={14} />
            </button>
          )}
        </div>

        <div className="header-actions">
          <button
            className="btn btn-sm"
            onClick={() => setShowParse(true)}
            title="Запустить парсинг из открытых источников"
          >
            <Refresh size={14} /> Обновить
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              const text = shortlistText(
                shortlistRows.length > 0 ? shortlistRows : scored.slice(0, 10),
                state.notes,
              );
              copyText(text).then((ok) =>
                showToast(
                  ok ? "Список скопирован в буфер" : "Ошибка копирования",
                ),
              );
            }}
            title="Скопировать список с контактами"
          >
            <Copy size={14} /> Копировать
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              downloadText(
                `suppliers-${new Date().toISOString().slice(0, 10)}.csv`,
                suppliersToCSV(scored),
              );
              showToast("CSV файл скачан");
            }}
            title="Экспорт в CSV"
          >
            <Download size={14} /> CSV
          </button>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() =>
              patch({ theme: state.theme === "light" ? "dark" : "light" })
            }
            title="Переключить тему"
          >
            {state.theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      <div className="app-body">
        {/* Sidebar */}
        <Sidebar />

        {/* Main */}
        <main className="main">
          {/* Toolbar */}
          <div className="toolbar">
            <div className="result-count">
              <b>{totalFound}</b>{" "}
              {plural(totalFound, "поставщик", "поставщика", "поставщиков")}
              {highCount > 0 && (
                <span className="result-stats">
                  {" "}
                  ·{" "}
                  <span style={{ color: "var(--green)" }}>
                    {highCount} высокий приоритет
                  </span>
                </span>
              )}
              {avgScore > 0 && (
                <span className="result-stats"> · средний балл {avgScore}</span>
              )}
            </div>

            <div className="toolbar-right">
              <select
                className="sort-select"
                value={state.sort}
                onChange={(e) => patch({ sort: e.target.value as SortKey })}
                aria-label="Сортировка"
              >
                <option value="score">По баллу</option>
                <option value="minOrderAsc">Мин. заказ ↑</option>
                <option value="priceAsc">Цена ↑</option>
                <option value="ratingDesc">Рейтинг ↓</option>
                <option value="verifiedDesc">Свежесть данных</option>
                <option value="nameAsc">По имени</option>
              </select>

              <div className="view-toggle">
                <button
                  className={`view-btn ${state.view === "cards" ? "active" : ""}`}
                  onClick={() => patch({ view: "cards" })}
                  title="Карточки"
                >
                  <Grid size={15} />
                </button>
                <button
                  className={`view-btn ${state.view === "table" ? "active" : ""}`}
                  onClick={() => patch({ view: "table" })}
                  title="Таблица"
                >
                  <Rows size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Рекомендация */}
          {topPick && totalFound > 0 && (
            <div className="top-pick">
              <div className="top-pick-label">
                💡 Рекомендуем написать первым
              </div>
              <div className="top-pick-body">
                <span className="top-pick-name">{topPick.supplier.name}</span>
                <span className="top-pick-city">{topPick.supplier.city}</span>
                <span className="top-pick-score">{topPick.total}/100</span>
                <span className="top-pick-reason">
                  {topPick.reasons[0] ?? "лучшее соответствие критериям"}
                </span>
                <button
                  className="btn btn-sm"
                  onClick={() => setSelected(topPick)}
                >
                  Открыть
                </button>
              </div>
            </div>
          )}

          {/* Results */}
          {totalFound === 0 ? (
            <EmptyState
              title="Ничего не найдено"
              hint="Попробуйте изменить фильтры или поисковый запрос"
              action={
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setFilter("categories", []);
                    setFilter("city", "");
                    setSearchInput("");
                  }}
                >
                  Сбросить фильтры
                </button>
              }
            />
          ) : state.view === "cards" ? (
            <div className="cards-grid">
              {scored.map((row) => (
                <SupplierCard
                  key={row.supplier.id}
                  supplier={row.supplier}
                  total={row.total}
                  onOpen={() => setSelected(row)}
                />
              ))}
            </div>
          ) : (
            <ResultsTable rows={scored} onOpen={setSelected} />
          )}
        </main>
      </div>

      {/* Compare tray */}
      {state.compare.length > 0 && (
        <div className="compare-bar">
          <span className="compare-label">
            <Scale size={14} /> Сравнение ({state.compare.length}/4):
          </span>
          {compareRows.map((r) => (
            <span key={r.supplier.id} className="compare-chip">
              {r.supplier.name}
              <span className="x" onClick={() => toggleCompare(r.supplier.id)}>
                ×
              </span>
            </span>
          ))}
          <button
            className="btn btn-sm btn-primary"
            onClick={() => setShowCompare(true)}
            disabled={compareRows.length < 2}
          >
            Сравнить
          </button>
        </div>
      )}

      {/* Modals */}
      {selected && (
        <DetailsPanel
          row={selected}
          onClose={() => setSelected(null)}
          onToast={showToast}
        />
      )}
      {showCompare && compareRows.length >= 2 && (
        <CompareModal
          rows={compareRows}
          onClose={() => setShowCompare(false)}
        />
      )}
      {showParse && <ParseModal onClose={() => setShowParse(false)} />}

      {/* Toast */}
      {toast && <div className="toast show">{toast}</div>}
    </div>
  );
}
