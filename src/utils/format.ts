const rubIntegerFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
});

const rubDecimalFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Форматирует сумму в целых копейках в рубли по правилам ru-RU.
 * По умолчанию для целых рублей выводит «131 786 ₽», а при наличии копеек — «131 786,50 ₽».
 */
export function formatRublesFromKopecks(
  kopecks: number,
  options: { alwaysShowKopecks?: boolean } = {},
): string {
  const rubles = kopecks / 100;
  const hasFractionalKopecks = Math.abs(kopecks % 100) !== 0;

  if (options.alwaysShowKopecks || hasFractionalKopecks) {
    return `${rubDecimalFormatter.format(rubles)}\u00A0₽`;
  }

  return `${rubIntegerFormatter.format(rubles)}\u00A0₽`;
}

/**
 * Склонение слова «позиция» в русском языке: 1 позиция, 2 позиции, 9 позиций.
 */
export function formatPositionCount(count: number): string {
  const abs = Math.abs(count);
  const mod100 = abs % 100;
  const mod10 = abs % 10;

  let word = 'позиций';
  if (mod100 < 11 || mod100 > 14) {
    if (mod10 === 1) {
      word = 'позиция';
    } else if (mod10 >= 2 && mod10 <= 4) {
      word = 'позиции';
    }
  }

  return `${count} ${word}`;
}

/**
 * Родительный падеж для предлогов «без учёта / кроме»: 1 позиции, 2 позиций, 21 позиции.
 */
export function formatPositionCountGenitive(count: number): string {
  const abs = Math.abs(count);
  const mod100 = abs % 100;
  const mod10 = abs % 10;

  const word = mod10 === 1 && mod100 !== 11 ? 'позиции' : 'позиций';
  return `${count} ${word}`;
}

/**
 * Заменяет дефис между числами на короткое тире для аккуратной типографики (2-3 -> 2–3).
 */
export function formatShippingEta(eta: string): string {
  return eta.replace(/(\d)-(\d)/g, '$1–$2');
}

/**
 * Форматирует временную метку комментария из epoch ms относительно текущего дня:
 * «Сегодня, 14:20», «Вчера, 18:05» или «20 дек., 11:30».
 */
export function formatCommentTimestamp(
  createdAt: number,
  now: Date = new Date(),
): string {
  const date = new Date(createdAt);
  const timeStr = date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86_400_000);

  if (diffDays === 0) {
    return `Сегодня, ${timeStr}`;
  }
  if (diffDays === 1) {
    return `Вчера, ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
  return `${dateStr}, ${timeStr}`;
}

/**
 * Формирует корректный URL статического ресурса с учётом base path Vite
 * (локальный dev-сервер, корневой домен или подпапка GitHub Pages).
 */
export function resolvePublicAssetUrl(
  assetPath: string,
  baseUrl: string = import.meta.env.BASE_URL,
): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const normalizedPath = assetPath.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}
