import { describe, expect, it } from 'vitest';
import {
  buildOrderScenarios,
  DEFAULT_SCENARIO_ID,
  RAW_ORDER,
  SCENARIO_ORDER,
} from './scenarios';
import {
  isAnalogApprovalItem,
  isMatchedItem,
  isUnavailableItem,
} from '../utils/orderCalculations';

describe('buildOrderScenarios', () => {
  const scenarios = buildOrderScenarios(RAW_ORDER, {
    baseUrl: '/test-plazma/',
  });

  it('opens on partial_unpaid by default with exact totals, 90% progress, and working PDF URL', () => {
    expect(DEFAULT_SCENARIO_ID).toBe('partial_unpaid');

    const defaultScenario = scenarios[DEFAULT_SCENARIO_ID];
    expect(defaultScenario.isDefault).toBe(true);
    expect(defaultScenario.stage).toBe('partially_matched');
    expect(defaultScenario.paymentStatus).toBe('unpaid');
    expect(defaultScenario.summary.matchedCount).toBe(9);
    expect(defaultScenario.summary.pendingCount).toBe(1);
    expect(defaultScenario.summary.matchedPercent).toBe(90);
    expect(defaultScenario.summary.totalKopecks).toBe(13178600);
    expect(defaultScenario.invoice.availability).toBe('available');
    expect(defaultScenario.invoice.number).toBe('DEMO-853933');
    expect(defaultScenario.invoice.url).toBe(
      '/test-plazma/materials/invoice-demo.pdf',
    );
    expect(defaultScenario.focusItemId).toBe(10);
    expect(defaultScenario.history.length).toBeGreaterThanOrEqual(3);
    expect(defaultScenario.offerValidityNote).toContain('3 рабочих дня');
    expect(defaultScenario.revisions).toHaveLength(1);
    expect(defaultScenario.revisions[0]?.status).toBe('active');
    expect(defaultScenario.revisions[0]?.totalKopecks).toBe(13178600);
  });

  it('hides prices and disables invoice download on early processing stages', () => {
    for (const id of ['received', 'matching'] as const) {
      const scenario = scenarios[id];
      expect(scenario.summary.matchedCount).toBe(0);
      expect(scenario.summary.pendingCount).toBe(10);
      expect(scenario.summary.matchedPercent).toBe(0);
      expect(scenario.summary.totalKopecks).toBe(0);
      expect(scenario.paymentStatus).toBe('not_issued');
      expect(scenario.invoice.availability).toBe('not_issued');
      expect(scenario.invoice.url).toBeNull();
      expect(scenario.revisions).toEqual([]);
      expect(scenario.offerValidityNote).toBeNull();
    }
  });

  it('demonstrates payment independence on partial_paid while keeping item 10 pending', () => {
    const paidScenario = scenarios.partial_paid;
    expect(paidScenario.stage).toBe('partially_matched');
    expect(paidScenario.paymentStatus).toBe('paid');
    expect(paidScenario.summary.matchedCount).toBe(9);
    expect(paidScenario.summary.pendingCount).toBe(1);
    expect(paidScenario.summary.totalKopecks).toBe(13178600);
    expect(paidScenario.invoice.availability).toBe('available');
  });

  it('handles interactive analog approval transitions (pending -> approved -> rejected)', () => {
    const pendingAnalog = scenarios.analog_approval;
    expect(pendingAnalog.stage).toBe('partially_matched');
    expect(pendingAnalog.summary.matchedCount).toBe(9);
    expect(pendingAnalog.summary.needsApprovalCount).toBe(1);
    expect(pendingAnalog.summary.totalKopecks).toBe(13178600);
    const pendingItem10 = pendingAnalog.items.find((i) => i.id === 10);
    expect(pendingItem10 && isAnalogApprovalItem(pendingItem10)).toBe(true);
    if (pendingItem10 && isAnalogApprovalItem(pendingItem10)) {
      const stiffnessDiff = pendingItem10.analogDiffs.find(
        (d) => d.label === 'Класс жёсткости',
      );
      expect(stiffnessDiff?.requested).toContain('Не указан в позиции');
    }

    const approvedAnalog = buildOrderScenarios(RAW_ORDER, {
      analogDecision: 'approved',
    }).analog_approval;
    expect(approvedAnalog.stage).toBe('ready');
    expect(approvedAnalog.paymentStatus).toBe('not_issued');
    expect(approvedAnalog.summary.matchedCount).toBe(10);
    expect(approvedAnalog.summary.matchedPercent).toBe(100);
    expect(approvedAnalog.summary.totalKopecks).toBe(13178600 + 162000 * 4);
    expect(approvedAnalog.invoice.availability).toBe('pending_reissue');
    expect(approvedAnalog.revisions).toHaveLength(2);
    expect(approvedAnalog.revisions[0]?.status).toBe('superseded');
    expect(approvedAnalog.revisions[0]?.statusLabel).toBe('Заменён');
    expect(approvedAnalog.revisions[1]?.version).toBe(2);
    expect(approvedAnalog.revisions[1]?.status).toBe('active');
    expect(approvedAnalog.revisions[1]?.deltaKopecks).toBe(648000);

    const rejectedAnalog = buildOrderScenarios(RAW_ORDER, {
      analogDecision: 'rejected',
    }).analog_approval;
    expect(rejectedAnalog.stage).toBe('partially_matched');
    expect(rejectedAnalog.summary.matchedCount).toBe(9);
    expect(rejectedAnalog.summary.pendingCount).toBe(1);
    expect(rejectedAnalog.summary.totalKopecks).toBe(13178600);
    expect(rejectedAnalog.invoice.availability).toBe('available');
  });

  it('distinguishes unavailable item from pending search and closes matching at 9/10', () => {
    const unavailableScenario = scenarios.item_unavailable;
    expect(unavailableScenario.stage).toBe('ready');
    expect(unavailableScenario.paymentStatus).toBe('unpaid');
    expect(unavailableScenario.summary.matchedCount).toBe(9);
    expect(unavailableScenario.summary.pendingCount).toBe(0);
    expect(unavailableScenario.summary.unavailableCount).toBe(1);
    expect(unavailableScenario.summary.resolvedPercent).toBe(100);
    expect(unavailableScenario.summary.totalKopecks).toBe(13178600);
    expect(unavailableScenario.invoice.availability).toBe('available');
    expect(unavailableScenario.invoice.secondaryNote).toContain(
      'на момент выставления счёта',
    );

    const item10 = unavailableScenario.items.find((i) => i.id === 10);
    expect(item10 && isUnavailableItem(item10)).toBe(true);
  });

  it('keeps paymentStatus as not_issued and does not substitute the 9-item PDF in ready_demo', () => {
    const readyScenario = scenarios.ready_demo;
    expect(readyScenario.stage).toBe('ready');
    expect(readyScenario.paymentStatus).toBe('not_issued');
    expect(readyScenario.summary.matchedCount).toBe(10);
    expect(readyScenario.summary.pendingCount).toBe(0);
    expect(readyScenario.summary.totalKopecks).toBe(13758600);
    expect(readyScenario.invoice.availability).toBe('pending_reissue');
    expect(readyScenario.invoice.url).toBeNull();

    const item10 = readyScenario.items.find((i) => i.id === 10);
    expect(item10 && isMatchedItem(item10) && item10.isDemoMock).toBe(true);
  });

  it('does not expose technical filenames like order.json in buyer-facing strings', () => {
    for (const id of SCENARIO_ORDER) {
      const s = scenarios[id];
      const textFields = [
        s.shortLabel,
        s.switcherHint,
        s.headline,
        s.statusDetail,
        s.nextStepText,
        s.buyerGuidance,
        s.invoice.note,
        s.invoice.secondaryNote ?? '',
        ...s.history.flatMap((h) => [h.title, h.detail]),
      ];
      for (const value of textFields) {
        expect(value).not.toMatch(/order\.json/i);
        expect(value).not.toMatch(/вместо SN4/i);
      }
    }
  });

  it('keeps all 7 scenarios registered and immutable on repeated builds', () => {
    expect(SCENARIO_ORDER).toHaveLength(7);
    const rebuilt = buildOrderScenarios(RAW_ORDER, { baseUrl: '/' });
    expect(rebuilt.partial_unpaid.items).toHaveLength(10);
    expect(rebuilt.partial_unpaid.summary.totalKopecks).toBe(13178600);
  });
});
