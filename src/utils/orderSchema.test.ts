import { describe, expect, it } from 'vitest';
import { RAW_ORDER, buildOrderScenarios } from '../data/scenarios';
import { parseRawOrder } from './orderSchema';
import {
  buildExcelFilename,
  buildExcelSheetData,
  getCellValue,
} from './exportExcel';
import { buildScenarioUrl, readScenarioFromSearch } from './urlScenario';

describe('Zod order schema validation', () => {
  it('validates the original educational order.json successfully', () => {
    const result = parseRawOrder(RAW_ORDER);
    expect(result.ok).toBe(true);
  });

  it('rejects corrupted totals or lost leading zeros in INN', () => {
    const badTotal = { ...RAW_ORDER, totalKopecks: 999999 };
    expect(parseRawOrder(badTotal).ok).toBe(false);

    const badInn = {
      ...RAW_ORDER,
      payer: { ...RAW_ORDER.payer, inn: '0' },
    };
    expect(parseRawOrder(badInn).ok).toBe(false);
  });
});

describe('URL scenario persistence', () => {
  it('reads valid scenario query params and falls back safely on invalid values', () => {
    expect(readScenarioFromSearch('')).toBe('partial_unpaid');
    expect(readScenarioFromSearch('?scenario=partial_paid')).toBe('partial_paid');
    expect(readScenarioFromSearch('?scenario=analog_approval')).toBe(
      'analog_approval',
    );
    expect(readScenarioFromSearch('?scenario=unknown_state')).toBe(
      'partial_unpaid',
    );
  });

  it('builds clean shareable URLs and omits query param for default scenario', () => {
    expect(
      buildScenarioUrl('https://example.github.io/plazma/', 'analog_approval'),
    ).toBe('https://example.github.io/plazma/?scenario=analog_approval');

    expect(
      buildScenarioUrl(
        'https://example.github.io/plazma/?scenario=analog_approval',
        'partial_unpaid',
      ),
    ).toBe('https://example.github.io/plazma/');
  });
});

describe('Excel export builder', () => {
  const scenarios = buildOrderScenarios(RAW_ORDER);

  it('produces numeric ruble total 131786 under the Sum column without substituting 0 for pending item 10', () => {
    const scenario = scenarios.partial_unpaid;
    const rows = buildExcelSheetData(scenario);

    // 4 header/spacer rows + 1 table header + 10 items + 1 spacer + 1 total = 17 rows
    expect(rows).toHaveLength(17);

    // Row index 14 is item #10 (pending)
    const pendingRow = rows[14];
    expect(getCellValue(pendingRow?.[7])).toBe('Уточняется');
    expect(getCellValue(pendingRow?.[8])).toBe('Не входит в сумму');

    // Final total row: column index 8 aligns directly under "Сумма, ₽"
    const totalRow = rows[16];
    expect(getCellValue(totalRow?.[8])).toBe(131786);

    expect(buildExcelFilename(scenario)).toBe('zayavka-853933.xlsx');
    expect(buildExcelFilename(scenarios.analog_approval)).toBe(
      'zayavka-853933-analog_approval.xlsx',
    );
  });
});
