import { useMemo } from "react";
import { CATEGORY_MAP, CERT_MAP, SOURCE_MAP, STAGE_MAP } from "../data/catalog";
import { supplierContactsText } from "../lib/export";
import { copyText } from "../lib/export";
import {
  money,
  shortDate,
  telHref,
  freshnessLabel,
  daysAgo,
} from "../lib/format";
import { scoreTone } from "../lib/match";
import { useApp } from "../store/AppContext";
import type { Scored, Supplier } from "../types";
import {
  Alert,
  Box,
  Check,
  Close,
  Copy,
  Mail,
  Note,
  Phone,
  Pin,
  Scale,
  Truck,
} from "./icons";
import { CertPills, PriceDots, ScoreRing, StageSelect } from "./ui";

interface Props {
  row: Scored;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function outreach(s: Supplier): string {
  const products = s.products.slice(0, 3).join(", ");
  return (
    `Здравствуйте! Меня зовут [имя], компания [название], мы ${CATEGORY_MAP[s.categories[0]]?.title.toLowerCase() ?? "закупаем продукты питания"}.\n` +
    `Интересуют: ${products}. Уточните, пожалуйста: актуальны ли цены, минимальная партия (${money(s.minOrderValue)}),` +
    ` сроки и условия доставки, какие документы можете предоставить.\nГотовы обсудить тестовую поставку.`
  );
}

export function DetailsPanel({ row, onClose, onToast }: Props) {
  const {
    state,
    stageOf,
    toggleCompare,
    toggleShortlist,
    setStage,
    setNote,
    scored,
  } = useApp();
  const s = row.supplier;
  const stage = stageOf(s.id);
  const inCompare = state.compare.includes(s.id);
  const inShortlist = state.shortlist.includes(s.id);

  const similar = useMemo(
    () =>
      scored
        .filter(
          (x) =>
            x.supplier.id !== s.id &&
            x.supplier.categories.some((c) => s.categories.includes(c)),
        )
        .slice(0, 3),
    [scored, s],
  );

  const isStale = daysAgo(s.lastVerified) > 120;

  return (
    <div className="detail-overlay" onClick={onClose}>
      <div
        className="detail-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Карточка поставщика"
      >
        <div className="detail-header">
          <div>
            <div
              style={{ display: "flex", alignItems: "center", gap: ".6rem" }}
            >
              <h2 style={{ fontSize: "1.2rem", fontWeight: 650 }}>{s.name}</h2>
              <ScoreRing total={row.total} size={40} />
            </div>
            <div className="detail-sub">
              <Pin size={13} /> {s.city} · {s.region}
              {s.federal && (
                <span className="badge-federal">работает по РФ</span>
              )}
              {s.tags.includes("live") && (
                <span className="badge-live">live 2ГИС</span>
              )}
              {s.rating != null && (
                <span className="detail-rating">★ {s.rating.toFixed(1)}</span>
              )}
            </div>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <Close size={18} />
          </button>
        </div>

        <div className="detail-body">
          {/* Рекомендация */}
          <div className={`reco reco--${scoreTone(row.total)}`}>
            <div className="reco-title">
              {row.total >= 75
                ? "Рекомендуем написать первым"
                : row.total >= 55
                  ? "Средний кандидат — уточнить условия"
                  : "Низкий приоритет"}
              <span className="reco-score">{row.total}/100</span>
            </div>
            {row.reasons.length > 0 && (
              <ul className="reco-list">
                {row.reasons.slice(0, 4).map((r) => (
                  <li key={r}>
                    <Check size={13} /> {r}
                  </li>
                ))}
              </ul>
            )}
            {row.risks.length > 0 && (
              <ul className="risk-list">
                {row.risks.slice(0, 4).map((r) => (
                  <li key={r}>
                    <Alert size={13} /> {r}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Контакты */}
          <div className="detail-section">
            <div className="detail-section-title">Контакты</div>
            <div className="contacts">
              {s.phone ? (
                <a className="contact" href={telHref(s.phone)}>
                  <Phone size={15} /> {s.phone}
                </a>
              ) : (
                <span className="contact contact--empty">
                  <Phone size={15} /> телефон не найден
                </span>
              )}
              {s.email ? (
                <a className="contact" href={`mailto:${s.email}`}>
                  <Mail size={15} /> {s.email}
                </a>
              ) : (
                <span className="contact contact--empty">
                  <Mail size={15} /> email не найден
                </span>
              )}
              {s.site ? (
                <a
                  className="contact"
                  href={s.site}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Box size={15} /> {s.site.replace(/^https?:\/\//, "")}
                </a>
              ) : (
                <span className="contact contact--empty">
                  <Box size={15} /> сайт не найден
                </span>
              )}
            </div>
            {s.tags.includes("live") && !s.phone && !s.email && !s.site && (
              <div className="live-note" style={{ marginTop: ".5rem" }}>
                Телефон, e-mail и сайт закрыты базовым тарифом Catalog API — они
                открыты в карточке организации, ссылка ниже.
              </div>
            )}
            {s.address && <div className="hint">Адрес: {s.address}</div>}
            {s.legalName && (
              <div className="hint">
                {s.legalName}
                {s.inn ? ` · ИНН ${s.inn}` : ""}
              </div>
            )}
            <div className="detail-actions">
              <button
                className="btn btn-sm"
                onClick={async () => {
                  const ok = await copyText(supplierContactsText(s));
                  onToast(
                    ok ? "Контакты скопированы" : "Не удалось скопировать",
                  );
                }}
              >
                <Copy size={14} /> Контакты
              </button>
              <button
                className="btn btn-sm"
                onClick={async () => {
                  const ok = await copyText(outreach(s));
                  onToast(
                    ok ? "Шаблон письма скопирован" : "Не удалось скопировать",
                  );
                }}
              >
                <Note size={14} /> Шаблон запроса КП
              </button>
              <button
                className={`btn btn-sm ${inCompare ? "btn-on" : ""}`}
                onClick={() => toggleCompare(s.id)}
              >
                <Scale size={14} />{" "}
                {inCompare ? "Убрать из сравнения" : "В сравнение"}
              </button>
              <button
                className={`btn btn-sm ${inShortlist ? "btn-on" : ""}`}
                onClick={() => toggleShortlist(s.id)}
              >
                {inShortlist ? "Убрать из шортлиста" : "В шортлист"}
              </button>
            </div>
          </div>

          {/* Условия */}
          <div className="detail-section">
            <div className="detail-section-title">Условия работы</div>
            <div className="detail-grid">
              <div className="detail-item">
                <div className="label">Минимальный объём заказа</div>
                <div className="value">{money(s.minOrderValue)}</div>
              </div>
              <div className="detail-item">
                <div className="label">Минимальная партия</div>
                <div className="value">
                  {s.minOrderQty
                    ? `${s.minOrderQty.value} ${s.minOrderQty.unit}`
                    : "—"}
                </div>
              </div>
              <div className="detail-item">
                <div className="label">Ценовой уровень</div>
                <div className="value">
                  <PriceDots level={s.priceLevel} />
                </div>
              </div>
              <div className="detail-item">
                <div className="label">Ориентир по цене</div>
                <div className="value">{s.priceNote ?? "—"}</div>
              </div>
              <div className="detail-item">
                <div className="label">Срок поставки</div>
                <div className="value">
                  {s.delivery.leadTimeDays != null
                    ? `${s.delivery.leadTimeDays} дн.`
                    : "уточняется"}
                </div>
              </div>
              <div className="detail-item">
                <div className="label">Логистика</div>
                <div className="value">
                  {s.delivery.own ? "свой транспорт" : "без автопарка"}
                  {s.delivery.toWarehouse ? " · до склада" : ""}
                </div>
              </div>
            </div>
            <div className="terms">
              <Truck size={14} /> {s.delivery.terms}
            </div>
          </div>

          {/* Документы */}
          <div className="detail-section">
            <div className="detail-section-title">Документы и сертификаты</div>
            <div className="card-tags">
              <CertPills certs={s.certs} required={state.filters.certs} />
            </div>
            <div className="hint">
              {s.docsReady
                ? "Пакет документов подтверждён при сборе карточки"
                : "Документы не подтверждены — запросить при первом контакте"}
              {s.certs.length > 0 &&
                ` · ${s.certs.map((c) => CERT_MAP[c]).join(", ")}`}
            </div>
          </div>

          {/* Разбор балла */}
          <div className="detail-section">
            <div className="detail-section-title">Почему такой балл</div>
            <div className="breakdown">
              {row.parts.map((p) => (
                <div className="br-row" key={p.key}>
                  <span className="br-label">{p.label}</span>
                  <div className="br-bar">
                    <div
                      className={`br-fill ${p.value >= 75 ? "hi" : p.value >= 50 ? "mid" : "lo"}`}
                      style={{ width: `${p.value}%` }}
                    />
                  </div>
                  <span className="br-val">
                    {p.value}
                    <span className="br-weight">×{p.weight}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Описаниe и теги */}
          {(s.description || s.tags.length > 0) && (
            <div className="detail-section">
              <div className="detail-section-title">Комментарий источника</div>
              {s.description && <p className="about">{s.description}</p>}
              <div className="card-tags" style={{ marginTop: ".4rem" }}>
                {s.tags.map((t) => (
                  <span key={t} className="card-tag">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Стадия и заметка */}
          <div className="detail-section">
            <div className="detail-section-title">Интерфейс менеджера</div>
            <div className="field">
              <div className="field-label">
                <span>Стадия</span>
                <span className="field-value">{STAGE_MAP[stage]?.hint}</span>
              </div>
              <StageSelect value={stage} onChange={(v) => setStage(s.id, v)} />
            </div>
            <div className="field" style={{ marginTop: ".6rem" }}>
              <div className="field-label">
                <span>Заметка по поставщику</span>
                <span className="field-value">
                  {(state.notes[s.id] ?? "").length} симв.
                </span>
              </div>
              <textarea
                className="detail-note"
                value={state.notes[s.id] ?? ""}
                placeholder="Договорились выслать прайс, нужен тестовый объём 50 кг, отсрочка 21 день…"
                onChange={(e) => setNote(s.id, e.target.value)}
              />
            </div>
          </div>

          {/* Источник */}
          <div className="detail-section">
            <div className="detail-section-title">Откуда данные</div>
            <div className="source-card">
              <div>
                <b>{SOURCE_MAP[s.sourceId]?.title ?? s.sourceId}</b>
                <div className="hint">{SOURCE_MAP[s.sourceId]?.note}</div>
              </div>
              <a
                className="btn btn-sm"
                href={s.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Открыть источник
              </a>
            </div>
            <div className={`hint ${isStale ? "warn" : ""}`}>
              Данные сверены {shortDate(s.lastVerified)} (
              {freshnessLabel(s.lastVerified)})
              {isStale && " — карточка устарела, перепроверьте при звонке"}
            </div>
          </div>

          {/* Похожие */}
          {similar.length > 0 && (
            <div className="detail-section">
              <div className="detail-section-title">Ещё в этой категории</div>
              <div className="similar">
                {similar.map((x) => (
                  <div className="similar-row" key={x.supplier.id}>
                    <span className="similar-name">{x.supplier.name}</span>
                    <span className="similar-city">{x.supplier.city}</span>
                    <span className={`similar-score s-${scoreTone(x.total)}`}>
                      {x.total}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
