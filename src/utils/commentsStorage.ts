import type { HistoryEvent, ItemComment, ScenarioId } from '../types/order';
import { SCENARIO_ORDER } from '../data/scenarios';
import { LEGACY_SCENARIO_MAP } from './urlScenario';
import { formatCommentTimestamp } from './format';

export const COMMENTS_STORAGE_KEY = 'plazma-order-853933-comments-v1';

export type CommentsByScenario = Partial<
  Record<ScenarioId, Record<number, ItemComment[]>>
>;

const VALID_SCENARIOS = new Set<string>(SCENARIO_ORDER);

function normalizeScenarioKey(key: string): ScenarioId | null {
  if (VALID_SCENARIOS.has(key)) {
    return key as ScenarioId;
  }
  if (key in LEGACY_SCENARIO_MAP) {
    return LEGACY_SCENARIO_MAP[key as keyof typeof LEGACY_SCENARIO_MAP];
  }
  return null;
}

function isValidItemComment(value: unknown): value is ItemComment {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const c = value as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.itemId === 'number' &&
    typeof c.text === 'string' &&
    typeof c.createdAt === 'number' &&
    Number.isFinite(c.createdAt)
  );
}

/**
 * Безопасно получает доступ к window.localStorage внутри try/catch:
 * при запрещённом хранении данных браузер бросает SecurityError уже на getter.
 */
function getSafeBrowserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Проверяет, доступно ли хранилище браузера для чтения и записи.
 */
export function isBrowserStorageAvailable(
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null,
): boolean {
  try {
    const resolved = storage === undefined ? getSafeBrowserStorage() : storage;
    if (!resolved) {
      return false;
    }
    const probeKey = `${COMMENTS_STORAGE_KEY}__probe`;
    resolved.setItem(probeKey, '1');
    resolved.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Безопасно читает комментарии по сценариям из localStorage.
 */
export function loadCommentsFromStorage(
  storage?: Pick<Storage, 'getItem'> | null,
): CommentsByScenario {
  try {
    const resolvedStorage =
      storage === undefined ? getSafeBrowserStorage() : storage;
    if (!resolvedStorage) {
      return {};
    }

    const raw = resolvedStorage.getItem(COMMENTS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return {};
    }

    const sanitized: CommentsByScenario = {};
    for (const [rawKey, itemsMap] of Object.entries(parsed)) {
      const scenarioKey = normalizeScenarioKey(rawKey);
      if (
        !scenarioKey ||
        typeof itemsMap !== 'object' ||
        itemsMap === null
      ) {
        continue;
      }

      const validItemsMap: Record<number, ItemComment[]> =
        sanitized[scenarioKey] ? { ...sanitized[scenarioKey] } : {};
      for (const [itemIdKey, list] of Object.entries(itemsMap)) {
        const numericId = Number(itemIdKey);
        if (!Number.isInteger(numericId) || !Array.isArray(list)) {
          continue;
        }
        const validComments = list.filter(isValidItemComment);
        if (validComments.length > 0) {
          validItemsMap[numericId] = validComments;
        }
      }

      if (Object.keys(validItemsMap).length > 0) {
        sanitized[scenarioKey] = validItemsMap;
      }
    }

    return sanitized;
  } catch {
    return {};
  }
}

export function saveCommentsToStorage(
  commentsByScenario: CommentsByScenario,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const resolvedStorage =
      storage === undefined ? getSafeBrowserStorage() : storage;
    if (!resolvedStorage) {
      return;
    }

    resolvedStorage.setItem(
      COMMENTS_STORAGE_KEY,
      JSON.stringify(commentsByScenario),
    );
  } catch {
    // SecurityError / QuotaExceededError не должны ломать интерфейс
  }
}

export interface TimedHistoryEvent {
  event: HistoryEvent;
  createdAt: number;
}

/**
 * Объединяет базовую историю сценария с динамическими событиями (комментарии и решения)
 * в строго хронологическом порядке. Дата комментариев форматируется динамически из createdAt.
 */
export function mergeChronologicalHistory(
  baseHistory: readonly HistoryEvent[],
  scenarioComments: Record<number, ItemComment[]> | undefined,
  decisionEvent: TimedHistoryEvent | null,
  now: Date = new Date(),
  visibleItemIds?: ReadonlySet<number>,
): HistoryEvent[] {
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();

  const priorDayEvents: TimedHistoryEvent[] = [];
  const todayOrLaterEvents: TimedHistoryEvent[] = [];

  if (scenarioComments) {
    for (const commentList of Object.values(scenarioComments)) {
      for (const comment of commentList) {
        if (visibleItemIds && !visibleItemIds.has(comment.itemId)) {
          continue;
        }
        const entry: TimedHistoryEvent = {
          createdAt: comment.createdAt,
          event: {
            id: `ev-${comment.id}`,
            timestamp: formatCommentTimestamp(comment.createdAt, now),
            title: `Комментарий к позиции № ${comment.itemId}`,
            detail: comment.text,
            actor: 'Покупатель',
            tone: 'info',
          },
        };

        if (comment.createdAt < startOfToday) {
          priorDayEvents.push(entry);
        } else {
          todayOrLaterEvents.push(entry);
        }
      }
    }
  }

  if (decisionEvent) {
    todayOrLaterEvents.push(decisionEvent);
  }

  if (priorDayEvents.length === 0 && todayOrLaterEvents.length === 0) {
    return [...baseHistory];
  }

  priorDayEvents.sort((a, b) => a.createdAt - b.createdAt);
  todayOrLaterEvents.sort((a, b) => a.createdAt - b.createdAt);

  return [
    ...priorDayEvents.map((item) => item.event),
    ...baseHistory,
    ...todayOrLaterEvents.map((item) => item.event),
  ];
}
