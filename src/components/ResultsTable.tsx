import { CATEGORY_MAP } from "../data/catalog";
import { compactMoney, hostOf } from "../lib/format";
import { scoreTone } from "../lib/match";
import { useApp } from "../store/AppContext";
import type { Scored } from "../types";

interface Props {
  rows: Scored[];
  onOpen: (row: Scored) => void;
}

export function ResultsTable({ rows, onOpen }: Props) {
  const { state, toggleCompare, toggleShortlist } = useApp();

  return (
    <div style={{ overflowX: "auto" }}>
      <table className="results-table">
        <thead>
          <tr>
            <th title="Балл соответствия вашим критериям">Балл</th>
            <th>Поставщик</th>
            <th>Город</th>
            <th>Категории</th>
            <th>Мин. заказ</th>
            <th>Цена</th>
            <th>Срок</th>
            <th>Документы</th>
            <th>Контакты</th>
            <th>Стадия</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = r.supplier;
            return (
              <tr key={s.id}>
                <td>
                  <span className={`table-score ${scoreTone(r.total)}`}>{r.total}</span>
                </td>
                <td>
                  <button className="link-btn" onClick={() => onOpen(r)}>
                    {s.name}
                  </button>
                  <div className="cell-sub">{s.products.slice(0, 3).join(", ")}</div>
                </td>
                <td>
                  {s.city}
                  {s.federal && <span className="badge-federal">РФ</span>}
                </td>
                <td>
                  {s.categories.map((c) => CATEGORY_MAP[c]?.short ?? c).join(", ")}
                </td>
                <td>{compactMoney(s.minOrderValue)}</td>
                <td>{s.priceLevel ? "₽".repeat(s.priceLevel) : "—"}</td>
                <td>{s.delivery.leadTimeDays != null ? `${s.delivery.leadTimeDays} дн.` : "—"}</td>
                <td>
                  {s.docsReady ? (
                    <span style={{ color: "var(--green)" }}>{s.certs.length} серт.</span>
                  ) : (
                    <span style={{ color: "var(--red)" }}>нет</span>
                  )}
                </td>
                <td>
                  <div className="cell-contacts">
                    {s.phone && <span>{s.phone}</span>}
                    {s.site && <span className="hint">{hostOf(s.site)}</span>}
                    {!s.phone && !s.site && <span className="hint">нет контактов</span>}
                  </div>
                </td>
                <td>{state.stages[s.id] ? STAGE_TITLES[state.stages[s.id]] : "Новый"}</td>
                <td>
                  <div className="row-actions">
                    <button
                      className={`btn btn-sm ${state.compare.includes(s.id) ? "btn-on" : ""}`}
                      onClick={() => toggleCompare(s.id)}
                      title="В сравнение"
                    >
                      ⊕
                    </button>
                    <button
                      className={`btn btn-sm ${state.shortlist.includes(s.id) ? "btn-on" : ""}`}
                      onClick={() => toggleShortlist(s.id)}
                      title="В шортлист"
                    >
                      ★
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const STAGE_TITLES: Record<string, string> = {
  new: "Новый",
  written: "Написали",
  sample: "Проба",
  agreed: "Договорились",
  rejected: "Отказ",
};
