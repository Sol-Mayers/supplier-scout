import type { ReactNode } from "react";
import type { CertId, StageId, Supplier } from "../types";
import { CERTS, STAGES, STAGE_MAP } from "../data/catalog";
import { scoreTone } from "../lib/match";
import { Check, Pin, Star, Truck } from "./icons";

export function ScoreRing({ total, size = 48 }: { total: number; size?: number }) {
  const tone = scoreTone(total);
  return (
    <div
      className={`score-ring ${tone}`}
      style={{ width: size, height: size, fontSize: size * 0.32 }}
      title={`Балл соответствия вашим критериям: ${total} из 100`}
    >
      {total}
    </div>
  );
}

export function PriceDots({ level }: { level?: Supplier["priceLevel"] }) {
  if (!level) return <span style={{ color: "var(--text3)" }}>цена —</span>;
  return (
    <span title="Ценовой уровень: 1 — дешевле рынка, 4 — премиум">
      {[1, 2, 3, 4].map((i) => (
        <span key={i} style={{ color: i <= level ? "var(--green)" : "var(--text3)", opacity: i <= level ? 1 : 0.35 }}>
          ₽
        </span>
      ))}
    </span>
  );
}

export function CertPills({ certs, required }: { certs: CertId[]; required?: CertId[] }) {
  if (certs.length === 0)
    return <span className="card-tag" style={{ color: "var(--red)", background: "var(--red-bg)" }}>нет документов</span>;
  return (
    <>
      {certs.map((c) => {
        const meta = CERTS.find((x) => x.id === c);
        const isRequired = required?.includes(c);
        return (
          <span
            key={c}
            className="card-tag"
            style={
              isRequired
                ? { background: "var(--green-bg)", color: "var(--green)", fontWeight: 600 }
                : undefined
            }
            title={meta?.title}
          >
            {meta?.short ?? c}
          </span>
        );
      })}
    </>
  );
}

export function StagePill({ stage }: { stage: StageId }) {
  const meta = STAGE_MAP[stage];
  const color =
    stage === "agreed"
      ? { bg: "var(--green-bg)", fg: "var(--green)" }
      : stage === "rejected"
        ? { bg: "var(--red-bg)", fg: "var(--red)" }
        : stage === "new"
          ? { bg: "var(--bg)", fg: "var(--text3)" }
          : { bg: "var(--orange-bg)", fg: "var(--orange)" };
  return (
    <span
      className="card-tag"
      style={{ background: color.bg, color: color.fg, fontWeight: 600 }}
      title={meta?.hint}
    >
      {meta?.title ?? stage}
    </span>
  );
}

export function StageSelect({ value, onChange }: { value: StageId; onChange: (s: StageId) => void }) {
  return (
    <select className="stage-select" value={value} onChange={(e) => onChange(e.target.value as StageId)}>
      {STAGES.map((s) => (
        <option key={s.id} value={s.id}>
          {s.title} — {s.hint}
        </option>
      ))}
    </select>
  );
}

export function MetaRow({ items }: { items: { icon?: ReactNode; text: string; tone?: string }[] }) {
  return (
    <div className="card-meta">
      {items.map((it, i) => (
        <span key={i} style={it.tone ? { color: it.tone } : undefined}>
          {it.icon} {it.text}
        </span>
      ))}
    </div>
  );
}

export function TrustLine({ s }: { s: Supplier }) {
  return (
    <div style={{ display: "flex", gap: ".6rem", alignItems: "center", fontSize: ".78rem", color: "var(--text3)" }}>
      {s.rating != null && (
        <span style={{ color: "var(--orange)", display: "inline-flex", alignItems: "center", gap: 2 }}>
          <Star size={13} /> {s.rating.toFixed(1)}
        </span>
      )}
      {s.delivery.own && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
          <Truck size={13} /> свой транспорт
        </span>
      )}
      {s.federal && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
          <Pin size={13} /> по РФ
        </span>
      )}
      {s.docsReady && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 2, color: "var(--green)" }}>
          <Check size={13} /> документы
        </span>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">🧺</div>
      <h3>{title}</h3>
      <p>{hint}</p>
      {action && <div style={{ marginTop: "1rem" }}>{action}</div>}
    </div>
  );
}
