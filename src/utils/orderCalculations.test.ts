import { describe, expect, it } from 'vitest';
import { RAW_ORDER } from '../data/scenarios';
import {
  calculateLineTotalKopecks,
  calculateOrderSummary,
  formatCompactShippingEta,
  isMatchedItem,
  validateRawOrderData,
} from './orderCalculations';
import {
  formatPositionCount,
  formatPositionCountGenitive,
  formatRublesFromKopecks,
  formatShippingEta,
  resolvePublicAssetUrl,
} from './format';

describe('orderCalculations and raw order.json integrity', () => {
  it('validates every matched line (unitPriceKopecks * quantity === lineTotalKopecks) and total 13 178 600 kopecks', () => {
    const matchedItems = RAW_ORDER.items.filter(isMatchedItem);
    expect(matchedItems).toHaveLength(9);

    for (const item of matchedItems) {
      expect(calculateLineTotalKopecks(item)).toBe(item.lineTotalKopecks);
    }

    const report = validateRawOrderData(RAW_ORDER);
    expect(report.isValid).toBe(true);
    expect(report.lineMismatches).toEqual([]);
    expect(report.calculatedTotalKopecks).toBe(13178600);
    expect(report.totalMatchesHeader).toBe(true);
    expect(report.countsMatchHeader).toBe(true);
  });

  it('preserves leading zeros in INN and KPP as strings', () => {
    expect(typeof RAW_ORDER.payer.inn).toBe('string');
    expect(typeof RAW_ORDER.payer.kpp).toBe('string');
    expect(RAW_ORDER.payer.inn).toBe('0000000000');
    expect(RAW_ORDER.payer.kpp).toBe('000000000');
  });

  it('keeps exact shipping ETAs for lines 1-7, lines 8-9, and null for pending line 10', () => {
    const byId = new Map(RAW_ORDER.items.map((item) => [item.id, item]));

    for (let id = 1; id <= 7; id += 1) {
      expect(byId.get(id)?.shippingEta).toBe('2-3 рабочих дня после оплаты');
    }

    for (let id = 8; id <= 9; id += 1) {
      expect(byId.get(id)?.shippingEta).toBe('5-7 рабочих дней после оплаты');
    }

    const tenth = byId.get(10);
    expect(tenth?.status).toBe('pending');
    expect(tenth?.supplierName).toBeNull();
    expect(tenth?.unitPriceKopecks).toBeNull();
    expect(tenth?.lineTotalKopecks).toBeNull();
    expect(tenth?.shippingEta).toBeNull();
  });

  it('handles scenarios with zero priced items cleanly', () => {
    const pendingOnly = RAW_ORDER.items.map((item) => ({
      id: item.id,
      clientName: item.clientName,
      supplierName: null,
      supplierSku: null,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
      status: 'pending' as const,
    }));

    const summary = calculateOrderSummary(pendingOnly);
    expect(summary.matchedCount).toBe(0);
    expect(summary.pendingCount).toBe(10);
    expect(summary.totalCount).toBe(10);
    expect(summary.totalKopecks).toBe(0);
    expect(summary.shippingEtaGroups).toEqual([]);
  });

  it('groups shipping ETAs across matched items with exact batch sums (65 844 ₽ and 65 942 ₽)', () => {
    const summary = calculateOrderSummary(RAW_ORDER.items);
    expect(summary.shippingEtaGroups).toEqual([
      {
        eta: '2-3 рабочих дня после оплаты',
        shortEta: '2–3 раб. дня',
        itemCount: 7,
        itemIds: [1, 2, 3, 4, 5, 6, 7],
        totalKopecks: 6584400,
        isExtended: false,
      },
      {
        eta: '5-7 рабочих дней после оплаты',
        shortEta: '5–7 раб. дней',
        itemCount: 2,
        itemIds: [8, 9],
        totalKopecks: 6594200,
        isExtended: true,
      },
    ]);
    expect(6584400 + 6594200).toBe(13178600);
  });
});

describe('format helpers', () => {
  it('formats whole rubles and fractional kopecks using ru-RU rules', () => {
    expect(formatRublesFromKopecks(13178600)).toBe('131\u00A0786\u00A0₽');
    expect(formatRublesFromKopecks(13178600, { alwaysShowKopecks: true })).toBe(
      '131\u00A0786,00\u00A0₽',
    );
    expect(formatRublesFromKopecks(12345)).toBe('123,45\u00A0₽');
  });

  it('declines Russian position counts accurately in nominative and genitive', () => {
    expect(formatPositionCount(1)).toBe('1 позиция');
    expect(formatPositionCount(2)).toBe('2 позиции');
    expect(formatPositionCount(4)).toBe('4 позиции');
    expect(formatPositionCount(9)).toBe('9 позиций');
    expect(formatPositionCount(10)).toBe('10 позиций');
    expect(formatPositionCount(21)).toBe('21 позиция');

    expect(formatPositionCountGenitive(1)).toBe('1 позиции');
    expect(formatPositionCountGenitive(2)).toBe('2 позиций');
    expect(formatPositionCountGenitive(5)).toBe('5 позиций');
    expect(formatPositionCountGenitive(11)).toBe('11 позиций');
    expect(formatPositionCountGenitive(21)).toBe('21 позиции');
  });

  it('formats shipping ETA ranges with en-dash and compact row labels', () => {
    expect(formatShippingEta('2-3 рабочих дня после оплаты')).toBe(
      '2–3 рабочих дня после оплаты',
    );
    expect(formatShippingEta('5-7 рабочих дней после оплаты')).toBe(
      '5–7 рабочих дней после оплаты',
    );
    expect(formatCompactShippingEta('2-3 рабочих дня после оплаты')).toBe(
      '2–3 раб. дня',
    );
    expect(formatCompactShippingEta('5-7 рабочих дней после оплаты')).toBe(
      '5–7 раб. дней',
    );
  });

  it('resolves static PDF paths cleanly for root, relative, and GitHub Pages subpath bases', () => {
    expect(resolvePublicAssetUrl('/materials/invoice-demo.pdf', '/')).toBe(
      '/materials/invoice-demo.pdf',
    );
    expect(resolvePublicAssetUrl('/materials/invoice-demo.pdf', './')).toBe(
      './materials/invoice-demo.pdf',
    );
    expect(
      resolvePublicAssetUrl('/materials/invoice-demo.pdf', '/plazma-online-client/'),
    ).toBe('/plazma-online-client/materials/invoice-demo.pdf');
  });
});
