import { afterEach, describe, expect, it } from 'vitest';
import type { HistoryEvent, ItemComment } from '../types/order';
import { formatCommentTimestamp } from './format';
import {
  COMMENTS_STORAGE_KEY,
  isBrowserStorageAvailable,
  loadCommentsFromStorage,
  mergeChronologicalHistory,
  saveCommentsToStorage,
  type CommentsByScenario,
} from './commentsStorage';

describe('commentsStorage and chronological history merging', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restoring undefined window in node test environment
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('persists and restores per-scenario comments safely without leaking between scenarios', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };

    const data: CommentsByScenario = {
      analog_approval: {
        10: [
          {
            id: 'c-1',
            itemId: 10,
            text: 'Нужен сертификат на Ostendorf',
            createdAt: 1000,
          },
        ],
      },
    };

    saveCommentsToStorage(data, fakeStorage);
    expect(store.has(COMMENTS_STORAGE_KEY)).toBe(true);

    const restored = loadCommentsFromStorage(fakeStorage);
    expect(restored.analog_approval?.[10]?.[0]?.text).toBe(
      'Нужен сертификат на Ostendorf',
    );
    expect(restored.created).toBeUndefined();
  });

  it('migrates legacy scenario keys (e.g. partial_unpaid -> payment) when reading storage', () => {
    const legacyJson = JSON.stringify({
      partial_unpaid: {
        10: [{ id: 'c-old', itemId: 10, text: 'Старый комм.', createdAt: 2000 }],
      },
    });
    const fakeStorage = { getItem: () => legacyJson };
    const restored = loadCommentsFromStorage(fakeStorage);
    expect(restored.payment?.[10]?.[0]?.text).toBe('Старый комм.');
  });

  it('does not throw when accessing window.localStorage getter raises SecurityError', () => {
    const blockedWindow = {} as Window & typeof globalThis;
    Object.defineProperty(blockedWindow, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Access is denied for this document.', 'SecurityError');
      },
    });
    globalThis.window = blockedWindow;

    expect(() => loadCommentsFromStorage()).not.toThrow();
    expect(loadCommentsFromStorage()).toEqual({});
    expect(isBrowserStorageAvailable()).toBe(false);
    expect(() =>
      saveCommentsToStorage({
        payment: {
          10: [{ id: 'c-x', itemId: 10, text: 'Test', createdAt: 1000 }],
        },
      }),
    ).not.toThrow();
  });

  it('returns empty object when storage contains invalid JSON', () => {
    const brokenStorage = {
      getItem: () => '{broken json',
    };
    expect(loadCommentsFromStorage(brokenStorage)).toEqual({});
  });

  it('formats comment dates dynamically from createdAt (Сегодня / Вчера / календарная дата)', () => {
    const now = new Date(2026, 11, 22, 14, 30, 0);
    const sameDay = new Date(2026, 11, 22, 9, 5, 0).getTime();
    const yesterday = new Date(2026, 11, 21, 18, 45, 0).getTime();
    const earlier = new Date(2026, 11, 15, 11, 20, 0).getTime();

    expect(formatCommentTimestamp(sameDay, now)).toMatch(/^Сегодня, 09:05$/);
    expect(formatCommentTimestamp(yesterday, now)).toMatch(/^Вчера, 18:45$/);
    expect(formatCommentTimestamp(earlier, now)).toMatch(/15.*11:20$/);
  });

  it('orders comments and analog approval decisions in exact chronological sequence', () => {
    const baseHistory: HistoryEvent[] = [
      {
        id: 'base-1',
        title: 'Предложен аналог',
        detail: 'Детали',
      },
    ];

    const now = new Date(2026, 11, 22, 14, 0, 0);
    const tBefore = new Date(2026, 11, 22, 12, 0, 0).getTime();
    const tDecision = new Date(2026, 11, 22, 12, 2, 0).getTime();
    const tAfter = new Date(2026, 11, 22, 12, 5, 0).getTime();

    const commentBefore: ItemComment = {
      id: 'c-before',
      itemId: 10,
      text: 'Уточнение до согласования',
      createdAt: tBefore,
    };

    const commentAfter: ItemComment = {
      id: 'c-after',
      itemId: 10,
      text: 'Уточнение после согласования',
      createdAt: tAfter,
    };

    const decisionEvent = {
      createdAt: tDecision,
      event: {
        id: 'ev-approved',
        timestamp: 'Сегодня, 12:02',
        title: 'Покупатель согласовал замену',
        detail: '10 из 10',
      },
    };

    const merged = mergeChronologicalHistory(
      baseHistory,
      { 10: [commentAfter, commentBefore] },
      decisionEvent,
      now,
    );

    expect(merged.map((e) => e.id)).toEqual([
      'base-1',
      'ev-c-before',
      'ev-approved',
      'ev-c-after',
    ]);
    expect(merged[1]?.timestamp).toBe('Сегодня, 12:00');
    expect(merged[3]?.timestamp).toBe('Сегодня, 12:05');
  });

  it('places previous-day comments before today events and filters by visibleItemIds', () => {
    const baseHistory: HistoryEvent[] = [
      {
        id: 'today-base',
        title: 'Создана',
        detail: '10 позиций',
      },
    ];

    const now = new Date(2026, 11, 22, 14, 0, 0);
    const yesterdayComment: ItemComment = {
      id: 'c-yesterday',
      itemId: 1,
      text: 'Вчерашний вопрос',
      createdAt: new Date(2026, 11, 21, 18, 30, 0).getTime(),
    };
    const hiddenItemComment: ItemComment = {
      id: 'c-hidden',
      itemId: 10,
      text: 'Скрытая позиция',
      createdAt: new Date(2026, 11, 22, 11, 0, 0).getTime(),
    };

    const merged = mergeChronologicalHistory(
      baseHistory,
      { 1: [yesterdayComment], 10: [hiddenItemComment] },
      null,
      now,
      new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]),
    );

    expect(merged.map((e) => e.id)).toEqual(['ev-c-yesterday', 'today-base']);
    expect(merged[0]?.timestamp).toBe('Вчера, 18:30');
  });
});
