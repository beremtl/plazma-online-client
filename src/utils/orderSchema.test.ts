import { describe, expect, it } from 'vitest';
import { RAW_ORDER, buildOrderScenarios } from '../data/scenarios';
import { parseRawOrder } from './orderSchema';
import {
  buildExcelFilename,
  buildExcelSheetData,
  getCellValue,
} from './exportExcel';
import {
  buildScenarioUrl,
  hasConflictingQueryAndHash,
  readScenarioFromLocation,
  readScenarioFromSearch,
} from './urlScenario';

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

describe('URL stage hash and legacy query persistence', () => {
  it('resolves all 7 core stage hashes and defaults clean or unknown URLs to payment', () => {
    expect(readScenarioFromLocation('', '')).toBe('payment');
    expect(readScenarioFromLocation('', '#unknown')).toBe('payment');
    expect(readScenarioFromLocation('', '#created')).toBe('created');
    expect(readScenarioFromLocation('', '#working')).toBe('working');
    expect(readScenarioFromLocation('', '#approval')).toBe('approval');
    expect(readScenarioFromLocation('', '#payment')).toBe('payment');
    expect(readScenarioFromLocation('', '#paid')).toBe('paid');
    expect(readScenarioFromLocation('', '#delivery')).toBe('delivery');
    expect(readScenarioFromLocation('', '#delivered')).toBe('delivered');
  });

  it('maps legacy V1 ?scenario= aliases and gives priority to explicit #hash', () => {
    expect(readScenarioFromSearch('?scenario=received')).toBe('created');
    expect(readScenarioFromSearch('?scenario=matching')).toBe('working');
    expect(readScenarioFromSearch('?scenario=partial_unpaid')).toBe('payment');
    expect(readScenarioFromSearch('?scenario=partial_paid')).toBe('paid');
    expect(readScenarioFromSearch('?scenario=analog_approval')).toBe(
      'analog_approval',
    );
    expect(readScenarioFromSearch('?scenario=item_unavailable')).toBe(
      'item_unavailable',
    );
    expect(readScenarioFromSearch('?scenario=ready_demo')).toBe('ready_demo');
    expect(readScenarioFromSearch('?scenario=unknown_state')).toBe('payment');

    // Явный #hash нового этапа сильнее старого ?scenario=
    expect(readScenarioFromLocation('?scenario=received', '#paid')).toBe('paid');
    expect(
      readScenarioFromLocation('?scenario=analog_approval', '#delivery'),
    ).toBe('delivery');
    expect(hasConflictingQueryAndHash('?scenario=received', '#paid')).toBe(true);
    expect(hasConflictingQueryAndHash('', '#paid')).toBe(false);
  });

  it('builds clean shareable URLs removing conflicting query params or hashes', () => {
    expect(
      buildScenarioUrl(
        'https://example.com/plazma/?scenario=received',
        'approval',
      ),
    ).toBe('https://example.com/plazma/#approval');

    expect(
      buildScenarioUrl('https://example.com/plazma/#payment', 'analog_approval'),
    ).toBe('https://example.com/plazma/?scenario=analog_approval');
  });
});

describe('Excel export builder', () => {
  const scenarios = buildOrderScenarios(RAW_ORDER);

  it('exports 10 items on payment with numeric ruble total 131786 and no 0 ₽ for pending item 10', () => {
    const scenario = scenarios.payment;
    const rows = buildExcelSheetData(scenario);

    // 4 header/spacer rows + 1 table header + 10 items + 1 spacer + 1 total = 17 rows
    expect(rows).toHaveLength(17);

    // Row index 14 is item #10 (pending)
    const pendingRow = rows[14];
    expect(getCellValue(pendingRow?.[7])).toBe('Уточняется');
    expect(getCellValue(pendingRow?.[8])).toBe('Вне счёта');

    // Final total row: column index 8 aligns directly under "Сумма, ₽"
    const totalRow = rows[16];
    expect(getCellValue(totalRow?.[8])).toBe(131786);

    expect(buildExcelFilename(scenario)).toBe('zayavka-853933.xlsx');
    expect(buildExcelFilename(scenarios.analog_approval)).toBe(
      'zayavka-853933-analog_approval.xlsx',
    );
  });

  it('exports strictly 9 paid items on paid, delivery, and delivered stages', () => {
    for (const id of ['paid', 'delivery', 'delivered'] as const) {
      const rows = buildExcelSheetData(scenarios[id]);
      // 4 header/spacer + 1 table header + 9 items + 1 spacer + 1 total = 16 rows
      expect(rows).toHaveLength(16);
      expect(getCellValue(rows[15]?.[8])).toBe(131786);
    }
    expect(buildExcelFilename(scenarios.paid)).toBe('zayavka-853933-paid.xlsx');
  });

  it('exports early stages without 0 ₽ or old unknown-cost text', () => {
    const rows = buildExcelSheetData(scenarios.created);
    expect(rows).toHaveLength(17);
    expect(getCellValue(rows[16]?.[0])).toBe(
      'Счёт появится на этапе согласования.',
    );
  });
});
