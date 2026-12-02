import { CATEGORY_MAP } from "../data/catalog";
import { compactMoney, freshnessLabel, hostOf } from "../lib/format";
import { scoreTone } from "../lib/match";
import { useApp } from "../store/AppContext";
import type { Supplier } from "../types";
import {
  CertPills,
  MetaRow,
  PriceDots,
  ScoreRing,
  StagePill,
  TrustLine,
} from "./ui";
import { Check, Globe, Pin, Plus, Scale } from "./icons";

interface Props {
  supplier: Supplier;
  total: number;
  onOpen: () => void;
}

export function SupplierCard({ supplier: s, total, onOpen }: Props) {
  const { state, stageOf, toggleCompare, toggleShortlist, setStage } = useApp();
  const inCompare = state.compare.includes(s.id);
  const inShortlist = state.shortlist.includes(s.id);
  const stage = stageOf(s.id);

  return (
    <article className={`card card--${scoreTone(total)}`}>
      <div className="card-top">
        <div style={{ minWidth: 0 }}>
          <div
            className="card-name"
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(e) => e.key === "Enter" && onOpen()}
            title="Открыть карточку поставщика"
          >
            {s.name}
          </div>
          <div className="card-city">
            <Pin size={12} /> {s.city} · {s.region}
            {s.federal && <span className="badge-federal">работает по РФ</span>}
            {s.tags.includes("live") && (
              <span className="badge-live">live 2ГИС</span>
            )}
          </div>
        </div>
        <ScoreRing total={total} />
      </div>

      <div className="card-cats">
        {s.categories.map((c) => (
          <span key={c} className="cat-dot" title={CATEGORY_MAP[c]?.title}>
            {CATEGORY_MAP[c]?.emoji} {CATEGORY_MAP[c]?.short}
          </span>
        ))}
      </div>

      <div className="card-products">
        {s.products.slice(0, 5).map((p) => (
          <span key={p} className="card-tag">
            {p}
          </span>
        ))}
      </div>

      <div className="card-specs">
        <div>
          <span className="spec-label">мин. заказ</span>
          <span className="spec-value">{compactMoney(s.minOrderValue)}</span>
        </div>
        <div>
          <span className="spec-label">цена</span>
          <span className="spec-value">
            <PriceDots level={s.priceLevel} />
          </span>
        </div>
        <div>
          <span className="spec-label">срок</span>
          <span className="spec-value">
            {s.delivery.leadTimeDays != null
              ? `${s.delivery.leadTimeDays} дн.`
              : "—"}
          </span>
        </div>
      </div>

      {s.priceNote && <div className="card-price-note">{s.priceNote}</div>}

      <div className="card-tags">
        <CertPills certs={s.certs} required={state.filters.certs} />
      </div>

      <MetaRow
        items={[
          {
            icon: <Globe size={12} />,
            text: hostOf(s.site) || "сайт не найден",
          },
          {
            icon: <Check size={12} />,
            text: `сверка ${freshnessLabel(s.lastVerified)}`,
          },
        ]}
      />
      <TrustLine s={s} />

      <div className="card-actions">
        <button className="btn btn-sm btn-primary" onClick={onOpen}>
          Подробнее
        </button>
        <button
          className={`btn btn-sm ${inCompare ? "btn-on" : ""}`}
          onClick={() => toggleCompare(s.id)}
          title={
            inCompare ? "Убрать из сравнения" : "Добавить в сравнение (до 4)"
          }
        >
          <Scale size={14} /> {inCompare ? "В сравнении" : "Сравнить"}
        </button>
        <button
          className={`btn btn-sm ${inShortlist ? "btn-on" : ""}`}
          onClick={() => toggleShortlist(s.id)}
          title="Короткий список «кому писать»"
        >
          {inShortlist ? <Check size={14} /> : <Plus size={14} />}
          {inShortlist ? "В шортлисте" : "В шортлист"}
        </button>
        <select
          className="stage-mini"
          value={stage}
          onChange={(e) => setStage(s.id, e.target.value as never)}
          title="Стадия работы с поставщиком"
          aria-label="Стадия работы"
        >
          {["new", "written", "sample", "agreed", "rejected"].map((id) => (
            <option key={id} value={id}>
              {
                {
                  new: "Новый",
                  written: "Написали",
                  sample: "Проба",
                  agreed: "Договорились",
                  rejected: "Отказ",
                }[id]
              }
            </option>
          ))}
        </select>
        <StagePill stage={stage} />
      </div>
    </article>
  );
}
