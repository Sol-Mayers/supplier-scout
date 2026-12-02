import type { Scored, Supplier } from "../types";
import { CERT_MAP, CATEGORY_MAP, SOURCE_MAP } from "../data/catalog";
import { money } from "./format";

const CSV_COLUMNS = [
  "Название",
  "Категории",
  "Товары",
  "Город",
  "Регион",
  "Мин. заказ",
  "Ценовой уровень",
  "Сертификаты",
  "Документы подтверждены",
  "Свой транспорт",
  "Доставка до склада",
  "Срок поставки, дн.",
  "Рейтинг",
  "Источник",
  "Ссылка на источник",
  "Телефон",
  "Email",
  "Сайт",
  "Балл соответствия",
];

function csvCell(value: string | number | boolean | undefined | null): string {
  const text = value == null ? "" : String(value);
  if (/[";\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function suppliersToCSV(rows: Scored[]): string {
  const lines = [CSV_COLUMNS.join(";")];
  for (const { supplier: s, total } of rows) {
    lines.push(
      [
        s.name,
        s.categories.map((c) => CATEGORY_MAP[c]?.short ?? c).join(", "),
        s.products.join(", "),
        s.city,
        s.region,
        money(s.minOrderValue),
        s.priceLevel != null ? "₽".repeat(s.priceLevel) : "",
        s.certs.map((c) => CERT_MAP[c] ?? c).join(", "),
        s.docsReady ? "да" : "нет",
        s.delivery.own ? "да" : "нет",
        s.delivery.toWarehouse ? "да" : "нет",
        s.delivery.leadTimeDays ?? "",
        s.rating ?? "",
        SOURCE_MAP[s.sourceId]?.title ?? s.sourceId,
        s.sourceUrl,
        s.phone ?? "",
        s.email ?? "",
        s.site ?? "",
        total,
      ]
        .map(csvCell)
        .join(";"),
    );
  }
  return lines.join("\r\n");
}

export function downloadText(filename: string, text: string, mime = "text/csv;charset=utf-8"): void {
  // BOM, чтобы Excel открывал кириллицу корректно
  const blob = new Blob(["\ufeff" + text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function supplierContactsText(s: Supplier): string {
  const lines = [`${s.name} (${SOURCE_MAP[s.sourceId]?.title ?? s.sourceId})`];
  if (s.phone) lines.push(`Телефон: ${s.phone}`);
  if (s.email) lines.push(`Email: ${s.email}`);
  if (s.site) lines.push(`Сайт: ${s.site}`);
  if (s.address) lines.push(`Адрес: ${s.address}`);
  lines.push(`Источник: ${s.sourceUrl}`);
  return lines.join("\n");
}

export function shortlistText(rows: Scored[], notes: Record<string, string>): string {
  const lines: string[] = ["Короткий список поставщиков — Supplier Scout", ""];
  rows.forEach((row, i) => {
    const s = row.supplier;
    lines.push(`${i + 1}. ${s.name} — ${s.city} — балл ${row.total}`);
    lines.push(`   Товары: ${s.products.slice(0, 4).join(", ")}`);
    lines.push(`   Мин. заказ: ${money(s.minOrderValue)}${s.phone ? ` · ${s.phone}` : ""}${s.email ? ` · ${s.email}` : ""}`);
    const note = notes[s.id];
    if (note) lines.push(`   Заметка: ${note}`);
    lines.push("");
  });
  return lines.join("\n");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
