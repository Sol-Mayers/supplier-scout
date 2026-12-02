import { useState } from "react";
import { CATEGORIES, CERTS, SOURCES, STAGES } from "../data/catalog";
import { compactMoney } from "../lib/format";
import { WEIGHT_META } from "../lib/match";
import { useApp } from "../store/AppContext";
import { Filter, Refresh, Sparkle } from "./icons";

export function Sidebar() {
  const {
    state,
    catalog,
    setFilter,
    toggleCategory,
    toggleCert,
    toggleSource,
    toggleStage,
    setWeight,
    resetAll,
  } = useApp();
  const [openWeights, setOpenWeights] = useState(false);

  const f = state.filters;
  const cities = Array.from(new Set(catalog.map((s) => s.city))).sort((a, b) =>
    a.localeCompare(b, "ru"),
  );

  const countByCategory = (id: string) =>
    catalog.filter((s) => s.categories.includes(id as never)).length;
  const countBySource = (id: string) =>
    catalog.filter((s) => s.sourceId === id).length;

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <span className="sidebar-head-title">
          <Filter size={14} /> Фильтры
        </span>
        <button
          className="btn btn-sm btn-ghost"
          onClick={resetAll}
          title="Сбросить фильтры, заметки и веса"
        >
          Сброс
        </button>
      </div>

      {/* Категории */}
      <div className="filter-section">
        <div className="filter-title">Категория товара</div>
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`chip ${f.categories.includes(c.id) ? "active" : ""}`}
              onClick={() => toggleCategory(c.id)}
              title={c.examples.slice(0, 4).join(", ")}
            >
              <span className="emoji">{c.emoji}</span>
              {c.short}
              <span className="chip-count">{countByCategory(c.id)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* География */}
      <div className="filter-section">
        <div className="filter-title">Город / регион</div>
        <select
          className="select"
          value={f.city}
          onChange={(e) => setFilter("city", e.target.value)}
        >
          <option value="">Любой город</option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        <label className="check">
          <input
            type="checkbox"
            checked={f.allowFederal}
            onChange={(e) => setFilter("allowFederal", e.target.checked)}
          />
          <span>Плюс поставщики «по всей России»</span>
        </label>
        {f.city && (
          <div className="hint">
            Регион{" "}
            <b>{catalog.find((s) => s.city === f.city)?.region ?? "—"}</b>:
            показываем город + регион + федеральных
          </div>
        )}
      </div>

      {/* Условия */}
      <div className="filter-section">
        <div className="filter-title">Условия закупки</div>
        <div className="field">
          <div className="field-label">
            <span>Минимальный заказ не выше</span>
            <span className="field-value">
              {f.maxMinOrder == null ? "не важно" : compactMoney(f.maxMinOrder)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={6}
            step={1}
            value={
              f.maxMinOrder == null
                ? 6
                : Math.max(
                    0,
                    [50, 100, 150, 200, 300, 500].findIndex(
                      (x) => x >= f.maxMinOrder! / 1000,
                    ),
                  )
            }
            onChange={(e) => {
              const idx = +e.target.value;
              if (idx >= 6) setFilter("maxMinOrder", null);
              else
                setFilter(
                  "maxMinOrder",
                  [50, 100, 150, 200, 300, 500][idx] * 1000,
                );
            }}
          />
        </div>

        <div className="field">
          <div className="field-label">
            <span>Ценовой уровень</span>
            <span className="field-value">
              {f.maxPriceLevel == null
                ? "не важно"
                : "до " + "₽".repeat(f.maxPriceLevel)}
            </span>
          </div>
          <div className="segmented">
            <button
              className={f.maxPriceLevel == null ? "on" : ""}
              onClick={() => setFilter("maxPriceLevel", null)}
            >
              все
            </button>
            {[1, 2, 3, 4].map((lv) => (
              <button
                key={lv}
                className={f.maxPriceLevel === lv ? "on" : ""}
                onClick={() => setFilter("maxPriceLevel", lv)}
              >
                {"₽".repeat(lv)}
              </button>
            ))}
          </div>
        </div>

        <label className="check">
          <input
            type="checkbox"
            checked={f.docsOnly}
            onChange={(e) => setFilter("docsOnly", e.target.checked)}
          />
          <span>Только подтверждённые документы</span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={f.ownFleetOnly}
            onChange={(e) => setFilter("ownFleetOnly", e.target.checked)}
          />
          <span>Свой автопарк</span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={f.toWarehouseOnly}
            onChange={(e) => setFilter("toWarehouseOnly", e.target.checked)}
          />
          <span>Доставка до нашего склада</span>
        </label>
      </div>

      {/* Сертификаты */}
      <div className="filter-section">
        <div className="filter-title">Наличие документов</div>
        <div className="chips">
          {CERTS.map((c) => (
            <button
              key={c.id}
              className={`chip ${f.certs.includes(c.id) ? "active" : ""}`}
              onClick={() => toggleCert(c.id)}
              title={c.title}
            >
              {c.short}
            </button>
          ))}
        </div>
      </div>

      {/* Стадии */}
      <div className="filter-section">
        <div className="filter-title">Стадия работы</div>
        <div className="chips">
          {STAGES.map((s) => (
            <button
              key={s.id}
              className={`chip ${f.stages.includes(s.id) ? "active" : ""}`}
              onClick={() => toggleStage(s.id)}
              title={s.hint}
            >
              {s.title}
            </button>
          ))}
        </div>
      </div>

      {/* Веса */}
      <div className="filter-section">
        <button className="accordion" onClick={() => setOpenWeights((v) => !v)}>
          <span>
            <Sparkle size={14} /> Что важно для решения
          </span>
          <span className="accordion-arrow">{openWeights ? "−" : "+"}</span>
        </button>
        {openWeights && (
          <div className="accordion-body">
            {WEIGHT_META.map((w) => (
              <div className="weight-row" key={w.key}>
                <span className="weight-label" title={w.hint}>
                  {w.label}
                </span>
                <div className="weight-controls">
                  {[0, 1, 2, 3].map((v) => (
                    <button
                      key={v}
                      className={`weight-btn ${state.weights[w.key as keyof typeof state.weights] === v ? "active" : ""}`}
                      onClick={() =>
                        setWeight(w.key as keyof typeof state.weights, v)
                      }
                      title={v === 0 ? "не важно" : `приоритет ${v}`}
                    >
                      {v === 0 ? "—" : v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="hint">
              Балл пересчитывается сразу. 0 — критерий игнорируется, 3 —
              критичен.
            </div>
          </div>
        )}
      </div>

      {/* Источники */}
      <div className="filter-section">
        <div className="filter-title">
          <Refresh size={12} /> Источники данных
        </div>
        <div className="sources">
          {SOURCES.map((src) => (
            <button
              key={src.id}
              className={`source-row ${f.sources.includes(src.id) ? "active" : ""}`}
              onClick={() => toggleSource(src.id)}
              title={src.note}
            >
              <span className="source-title">{src.title}</span>
              <span className="source-count">{countBySource(src.id)}</span>
            </button>
          ))}
        </div>
        {state.lastSync && (
          <div className="hint">
            Последний прогон: {new Date(state.lastSync).toLocaleString("ru-RU")}
          </div>
        )}
      </div>
    </aside>
  );
}
