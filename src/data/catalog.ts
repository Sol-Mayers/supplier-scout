import type { Category, CertId, SourceDef, Stage } from "../types";

export const CATEGORIES: Category[] = [
  {
    id: "dairy",
    title: "Молочная продукция",
    short: "Молочка",
    emoji: "🥛",
    examples: ["молоко", "творог", "сыр", "сливки", "йогурт"],
  },
  {
    id: "meat",
    title: "Мясо и птица",
    short: "Мясо",
    emoji: "🍗",
    examples: ["курица", "говядина", "фарш", "индейка", "колбаса"],
  },
  {
    id: "produce",
    title: "Овощи, фрукты, зелень",
    short: "Овощи",
    emoji: "🥬",
    examples: ["картофель", "томаты", "зелень", "яблоки", "овощи"],
  },
  {
    id: "bakery",
    title: "Хлеб и кондитерские изделия",
    short: "Хлеб",
    emoji: "🥐",
    examples: ["хлеб", "круассан", "торт", "печенье", "выпечка"],
  },
  {
    id: "frozen",
    title: "Замороженная продукция",
    short: "Заморозка",
    emoji: "🧊",
    examples: ["овощная смесь", "ягоды", "рыба", "блины", "полуфабрикаты"],
  },
  {
    id: "grocery",
    title: "Бакалея",
    short: "Бакалея",
    emoji: "🌾",
    examples: ["мука", "крупы", "макароны", "сахар", "рис"],
  },
  {
    id: "sauces",
    title: "Масла, соусы, специи",
    short: "Соусы",
    emoji: "🫙",
    examples: ["масло подсолнечное", "кетчуп", "специи", "майонез", "соус"],
  },
  {
    id: "beverages",
    title: "Напитки",
    short: "Напитки",
    emoji: "🧃",
    examples: ["вода", "сок", "чай", "кофе", "лимонад"],
  },
  {
    id: "semis",
    title: "Полуфабрики и готовая еда",
    short: "Готовая еда",
    emoji: "🍱",
    examples: ["пельмени", "котлеты", "салаты", "ланч-бокс", "соус к пасте"],
  },
  {
    id: "packaging",
    title: "Упаковка и тара",
    short: "Упаковка",
    emoji: "📦",
    examples: ["контейнер", "крафт-пакет", "крышка", "гофрокороб", "стакан"],
  },
];

export const CATEGORY_MAP: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
);

export const CERTS: { id: CertId; title: string; short: string }[] = [
  { id: "gost", title: "ГОСТ", short: "ГОСТ" },
  { id: "trts", title: "Декларации ТР ТС", short: "ТР ТС" },
  { id: "haccp", title: "ХАССП / HACCP", short: "ХАССП" },
  { id: "organic", title: "Органик / Эко", short: "Органик" },
  { id: "halal", title: "Halal", short: "Halal" },
  { id: "iso", title: "ISO 22000", short: "ISO" },
];

export const CERT_MAP: Record<string, string> = Object.fromEntries(
  CERTS.map((c) => [c.id, c.title]),
);

export const STAGES: Stage[] = [
  { id: "new", title: "Новый", hint: "Найден, контакта не было" },
  { id: "written", title: "Написали", hint: "Запрос КП отправлен" },
  { id: "sample", title: "Проба / образцы", hint: "Ждём образец и отсрочку" },
  { id: "agreed", title: "Договорились", hint: "Условия согласованы" },
  { id: "rejected", title: "Отказ", hint: "Не подошёл по условиям" },
];

export const STAGE_MAP: Record<string, Stage> = Object.fromEntries(
  STAGES.map((s) => [s.id, s]),
);

export const SOURCES: SourceDef[] = [
  {
    id: "twogis",
    title: "2ГИС",
    kind: "cards",
    homepage: "https://2gis.ru",
    extracts: ["название", "адрес", "телефон", "сайт", "график", "категория"],
    note: "Карточки организаций: быстрый сбор контактов и привязки к городу.",
  },
  {
    id: "yandex",
    title: "Яндекс Карты",
    kind: "cards",
    homepage: "https://yandex.ru/maps",
    extracts: ["название", "телефон", "сайт", "рейтинг", "отзывы"],
    note: "Дополняет рейтинг и отзывы, перекрёстно проверяет телефон.",
  },
  {
    id: "rusprofile",
    title: "РосПрофиль (ЕГРЮЛ)",
    kind: "registry",
    homepage: "https://rusprofile.ru",
    extracts: [
      "юрлицо",
      "ИНН",
      "ОГРН",
      "виды деятельности",
      "дата регистрации",
    ],
    note: "Юридическая чистота: статус компании, руководители, ОКВЭД.",
  },
  {
    id: "supl",
    title: "SUPL — биржа поставщиков",
    kind: "marketplace",
    homepage: "https://supl.biz",
    extracts: ["товар", "цена", "минимальная партия", "условия поставки"],
    note: "Публичные офферы: цена за единицу и минимальный объём.",
  },
  {
    id: "promportal",
    title: "ПромПортал",
    kind: "catalog",
    homepage: "https://promportal.su",
    extracts: ["товар", "цена", "регион", "телефон"],
    note: "Каталог производителей и оптовых баз по отраслям.",
  },
  {
    id: "fscape",
    title: "Реестр деклараций Росаккредитации",
    kind: "registry",
    homepage: "https://fcareg.rosaccreditation.ru",
    extracts: ["декларации ТР ТС", "сроки действия", "протоколы"],
    note: "Подтверждение сертификатов и деклараций по ИНН.",
  },
];

export const SOURCE_MAP: Record<string, SourceDef> = Object.fromEntries(
  SOURCES.map((s) => [s.id, s]),
);

export const PRICE_LEVELS = [
  { level: 1, label: "₽", hint: "низкая оптовая цена" },
  { level: 2, label: "₽₽", hint: "средняя по рынку" },
  { level: 3, label: "₽₽₽", hint: "выше средней" },
  { level: 4, label: "₽₽₽₽", hint: "премиум / мелкие партии" },
];

export const CITIES = [
  "Москва",
  "Санкт-Петербург",
  "Казань",
  "Нижний Новгород",
  "Самара",
  "Уфа",
  "Екатеринбург",
  "Челябинск",
  "Новосибирск",
  "Краснодар",
  "Ростов-на-Дону",
  "Воронеж",
  "Красноярск",
  "Владивосток",
];

export const MOQ_PRESETS = [50000, 100000, 250000, 500000, 1000000];

/** Город → федеральный округ. Используется для скоринга географии. */
export const REGION_OF_CITY: Record<string, string> = {
  Москва: "ЦФО",
  Воронеж: "ЦФО",
  Белгород: "ЦФО",
  "Санкт-Петербург": "СЗФО",
  Новгород: "СЗФО",
  Мурманск: "СЗФО",
  Калининград: "СЗФО",
  Казань: "ПФО",
  "Нижний Новгород": "ПФО",
  Самара: "ПФО",
  Уфа: "ПФО",
  Киров: "ПФО",
  Саратов: "ПФО",
  Екатеринбург: "УФО",
  Челябинск: "УФО",
  Тюмень: "УФО",
  Новосибирск: "СФО",
  Красноярск: "СФО",
  "Улан-Удэ": "СФО",
  Омск: "СФО",
  Краснодар: "ЮФО",
  "Ростов-на-Дону": "ЮФО",
  Армавир: "ЮФО",
  Махачкала: "ЮФО",
  Ставрополь: "ЮФО",
  Владивосток: "ДФО",
  Хабаровск: "ДФО",
};

export const REGIONS = Array.from(new Set(Object.values(REGION_OF_CITY)));
