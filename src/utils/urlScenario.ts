import type { ScenarioId } from '../types/order';
import { DEFAULT_SCENARIO_ID, SCENARIO_ORDER } from '../data/scenarios';

export const SCENARIO_QUERY_PARAM = 'scenario';

const VALID_SCENARIO_SET = new Set<string>(SCENARIO_ORDER);

export function isScenarioId(value: string | null | undefined): value is ScenarioId {
  return typeof value === 'string' && VALID_SCENARIO_SET.has(value);
}

/**
 * Извлекает идентификатор демо-сценария из query-строки URL.
 * При отсутствии или неизвестном значении безопасно возвращает сценарий по умолчанию.
 */
export function readScenarioFromSearch(search: string): ScenarioId {
  const params = new URLSearchParams(search);
  const candidate = params.get(SCENARIO_QUERY_PARAM);
  return isScenarioId(candidate) ? candidate : DEFAULT_SCENARIO_ID;
}

/**
 * Формирует URL с параметром ?scenario=... (для дефолтного сценария очищает параметр,
 * оставляя чистую ссылку на заявку).
 */
export function buildScenarioUrl(currentHref: string, scenarioId: ScenarioId): string {
  const url = new URL(currentHref);
  if (scenarioId === DEFAULT_SCENARIO_ID) {
    url.searchParams.delete(SCENARIO_QUERY_PARAM);
  } else {
    url.searchParams.set(SCENARIO_QUERY_PARAM, scenarioId);
  }
  return url.toString();
}

export function syncScenarioToBrowserUrl(scenarioId: ScenarioId): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const nextUrl = buildScenarioUrl(window.location.href, scenarioId);
    if (nextUrl !== window.location.href) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Защита от ограниченных окружений (sandboxed iframe / file://)
  }
}
