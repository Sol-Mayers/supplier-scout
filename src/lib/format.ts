export const rub = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

export function money(value?: number | null): string {
  if (value == null) return "—";
  return rub.format(value);
}

export function compactMoney(value?: number | null): string {
  if (value == null) return "—";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)} млн ₽`;
  if (value >= 1000) return `${Math.round(value / 1000)} тыс ₽`;
  return `${value} ₽`;
}

const MONTHS = [
  "янв",
  "фев",
  "мар",
  "апр",
  "мая",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
];

export function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function daysAgo(iso: string): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 9999;
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 86_400_000));
}

export function freshnessLabel(iso: string): string {
  const days = daysAgo(iso);
  if (days <= 1) return "сегодня";
  if (days < 7) return `${days} дн. назад`;
  if (days < 31) return `${Math.round(days / 7)} нед. назад`;
  if (days < 365) return `${Math.round(days / 30)} мес. назад`;
  return "больше года назад";
}

/** Свежесть карточки как множитель 0…1 для скоринга. */
export function freshnessFactor(iso: string): number {
  const days = daysAgo(iso);
  if (days <= 30) return 1;
  if (days <= 90) return 0.85;
  if (days <= 180) return 0.6;
  if (days <= 365) return 0.35;
  return 0.15;
}

export function telHref(phone?: string): string {
  return phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
}

export function hostOf(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}
