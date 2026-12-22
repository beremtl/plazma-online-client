import type {
  CoreStageId,
  ExtraDemoId,
  LegacyScenarioAlias,
  ScenarioId,
} from '../types/order';
import {
  CORE_STAGE_ORDER,
  DEFAULT_SCENARIO_ID,
  EXTRA_DEMO_ORDER,
  SCENARIO_ORDER,
} from '../data/scenarios';

export const SCENARIO_QUERY_PARAM = 'scenario';

const CORE_STAGE_SET = new Set<string>(CORE_STAGE_ORDER);
const EXTRA_DEMO_SET = new Set<string>(EXTRA_DEMO_ORDER);
const VALID_SCENARIO_SET = new Set<string>(SCENARIO_ORDER);

export const LEGACY_SCENARIO_MAP: Record<LegacyScenarioAlias, CoreStageId> = {
  received: 'created',
  matching: 'working',
  partial_unpaid: 'payment',
  partial_paid: 'paid',
};

export function isCoreStageId(
  value: string | null | undefined,
): value is CoreStageId {
  return typeof value === 'string' && CORE_STAGE_SET.has(value);
}

export function isExtraDemoId(
  value: string | null | undefined,
): value is ExtraDemoId {
  return typeof value === 'string' && EXTRA_DEMO_SET.has(value);
}

export function isScenarioId(
  value: string | null | undefined,
): value is ScenarioId {
  return typeof value === 'string' && VALID_SCENARIO_SET.has(value);
}

function isLegacyAlias(
  value: string | null | undefined,
): value is LegacyScenarioAlias {
  return typeof value === 'string' && value in LEGACY_SCENARIO_MAP;
}

/**
 * Извлекает этап из hash (#created..#delivered) или параметра ?scenario=.
 * Приоритет: явный #hash нового этапа → ?scenario= (включая алиасы V1) → 'payment'.
 */
export function readScenarioFromLocation(
  search: string,
  hash = '',
): ScenarioId {
  const normalizedHash = hash.replace(/^#/, '').trim();
  if (isCoreStageId(normalizedHash)) {
    return normalizedHash;
  }

  const params = new URLSearchParams(search);
  const candidate = params.get(SCENARIO_QUERY_PARAM);
  if (isExtraDemoId(candidate)) {
    return candidate;
  }
  if (isLegacyAlias(candidate)) {
    return LEGACY_SCENARIO_MAP[candidate];
  }
  if (isCoreStageId(candidate)) {
    return candidate;
  }

  return DEFAULT_SCENARIO_ID;
}

/**
 * Обратная совместимость: чтение только query-строки.
 */
export function readScenarioFromSearch(search: string): ScenarioId {
  return readScenarioFromLocation(search, '');
}

/**
 * Проверяет, содержит ли URL одновременно явный #hash нового этапа
 * и устаревший конфликтующий параметр ?scenario=.
 */
export function hasConflictingQueryAndHash(
  search: string,
  hash: string,
): boolean {
  const normalizedHash = hash.replace(/^#/, '').trim();
  if (!isCoreStageId(normalizedHash)) {
    return false;
  }
  const params = new URLSearchParams(search);
  return params.has(SCENARIO_QUERY_PARAM);
}

/**
 * Формирует прямую ссылку на этап или доп. сценарий:
 * - для 7 основных этапов: убирает ?scenario= и ставит #<stageId>;
 * - для 3 доп. демо V1: убирает #hash и ставит ?scenario=<demoId>.
 */
export function buildScenarioUrl(
  currentHref: string,
  scenarioId: ScenarioId,
): string {
  const url = new URL(currentHref);
  if (isCoreStageId(scenarioId)) {
    url.searchParams.delete(SCENARIO_QUERY_PARAM);
    url.hash = `#${scenarioId}`;
  } else {
    url.hash = '';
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
