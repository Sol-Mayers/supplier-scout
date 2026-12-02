import { useMemo } from "react";
import { CATEGORY_MAP, CERT_MAP, SOURCE_MAP } from "../data/catalog";
import { compactMoney, money } from "../lib/format";
import { useApp } from "../store/AppContext";
import type { Scored, Supplier } from "../types";
import { Close } from "./icons";

interface Props {
  rows: Scored[];
  onClose: () => void;
}

type RowDef = {
  label: string;
  get: (s: Supplier) => string;
  /** Чем больше значение, тем лучше (для подсветки). */
  better?: "high" | "low";
  num?: (s: Supplier) => number | null;
};

const ROWS: RowDef[] = [
  { label: "Балл соответствия", get: () => "", better: "high" },
  { label: "Категории", get: (s) => s.categories.map((c) => CATEGORY_MAP[c]?.short ?? c).join(", ") },
  { label: "Товары", get: (s) => s.products.slice(0, 6).join(", ") },
  { label: "Город / регион", get: (s) => `${s.city} · ${s.region}` },
  { label: "Радиус работы", get: (s) => (s.federal ? "По всей России" : "Локально / регион") },
  {
    label: "Минимальный заказ",
    get: (s) => money(s.minOrderValue),
    better: "low",
    num: (s) => s.minOrderValue ?? null,
  },
  { label: "Мин. партия", get: (s) => (s.minOrderQty ? `${s.minOrderQty.value} ${s.minOrderQty.unit}` : "—") },
  {
    label: "Ценовой уровень",
    get: (s) => (s.priceLevel ? "₽".repeat(s.priceLevel) : "—"),
    better: "low",
    num: (s) => s.priceLevel ?? null,
  },
  { label: "Ориентир цены", get: (s) => s.priceNote ?? "—" },
  { label: "Документы", get: (s) => (s.docsReady ? "подтверждены" : "не подтверждены") },
  { label: "Сертификаты", get: (s) => (s.certs.length ? s.certs.map((c) => CERT_MAP[c]).join(", ") : "нет") },
  {
    label: "Сертификатов, шт",
    get: (s) => String(s.certs.length),
    better: "high",
    num: (s) => s.certs.length,
  },
  { label: "Условия доставки", get: (s) => s.delivery.terms },
  {
    label: "Срок поставки, дн.",
    get: (s) => (s.delivery.leadTimeDays != null ? String(s.delivery.leadTimeDays) : "—"),
    better: "low",
    num: (s) => s.delivery.leadTimeDays ?? null,
  },
  {
    label: "Доставка до склада",
    get: (s) => (s.delivery.toWarehouse ? "да" : "нет"),
    better: "high",
    num: (s) => (s.delivery.toWarehouse ? 1 : 0),
  },
  {
    label: "Свой автопарк",
    get: (s) => (s.delivery.own ? "да" : "нет"),
    better: "high",
    num: (s) => (s.delivery.own ? 1 : 0),
  },
  {
    label: "Рейтинг",
    get: (s) => (s.rating != null ? s.rating.toFixed(1) : "—"),
    better: "high",
    num: (s) => s.rating ?? null,
  },
  { label: "Телефон", get: (s) => s.phone ?? "—" },
  { label: "Email", get: (s) => s.email ?? "—" },
  { label: "Сайт", get: (s) => s.site ?? "—" },
  { label: "Источник", get: (s) => SOURCE_MAP[s.sourceId]?.title ?? s.sourceId },
];

export function CompareModal({ rows, onClose }: Props) {
  const { state } = useApp();

  /** Значения для подсветки лучшего поставщика в строке. */
  const bests = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const row of ROWS) {
      if (row.label === "Балл соответствия") {
        const top = [...rows].sort((a, b) => b.total - a.total)[0];
        map.set(row.label, top?.supplier.id ?? null);
        continue;
      }
      if (!row.num || !row.better) {
        map.set(row.label, null);
        continue;
      }
      const values = rows
        .map((r) => ({ id: r.supplier.id, v: row.num!(r.supplier) }))
        .filter((x) => x.v != null) as { id: string; v: number }[];
      if (values.length < 2) {
        map.set(row.label, null);
        continue;
      }
      values.sort((a, b) => (row.better === "high" ? b.v - a.v : a.v - b.v));
      // подсвечиваем только если лучший реально отличается
      map.set(row.label, values[0].v === values[1].v ? null : values[0].id);
    }
    return map;
  }, [rows]);

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Сравнение поставщиков">
        <div className="modal-head">
          <div className="modal-title">Сравнение поставщиков ({rows.length})</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Закрыть">
            <Close size={18} />
          </button>
        </div>
        <p className="hint" style={{ marginBottom: ".75rem" }}>
          Зелёным подсвечено лучшее значение в строке. Зелёная плашка «В шортлисте» — то, что уже отмечено для контакта.
        </p>
        <div style={{ overflowX: "auto" }}>
          <table className="compare-table">
            <thead>
              <tr>
                <th style={{ minWidth: 150 }}>Критерий</th>
                {rows.map((r) => (
                  <th key={r.supplier.id}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <span style={{ color: "var(--text)" }}>{r.supplier.name}</span>
                      <span style={{ fontWeight: 400 }}>{r.supplier.city}</span>
                      {state.shortlist.includes(r.supplier.id) && (
                        <span className="mini-badge">в шортлисте</span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label}>
                  <th>{row.label}</th>
                  {rows.map((r) => {
                    const best = bests.get(row.label) === r.supplier.id;
                    const value =
                      row.label === "Балл соответствия"
                        ? `${r.total} / 100`
                        : row.get(r.supplier);
                    return (
                      <td key={r.supplier.id} className={best ? "best" : ""}>
                        {value || "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <th>Моя заметка</th>
                {rows.map((r) => (
                  <td key={r.supplier.id}>{state.notes[r.supplier.id] || <span className="hint">пусто</span>}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="modal-foot">
          <span className="hint">Минимальный заказ: {rows.map((r) => compactMoney(r.supplier.minOrderValue)).join(" · ")}</span>
          <button className="btn btn-primary btn-sm" onClick={onClose}>
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
