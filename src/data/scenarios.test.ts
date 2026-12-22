import { describe, expect, it } from 'vitest';
import {
  buildOrderScenarios,
  CORE_STAGE_ORDER,
  CORE_STAGES,
  DEFAULT_SCENARIO_ID,
  RAW_ORDER,
  SCENARIO_ORDER,
} from './scenarios';
import {
  isAnalogApprovalItem,
  isMatchedItem,
  isUnavailableItem,
} from '../utils/orderCalculations';

describe('buildOrderScenarios (V2 7-stage lifecycle + V1 extra demos)', () => {
  const scenarios = buildOrderScenarios(RAW_ORDER, {
    baseUrl: '/plazma-online-client/',
  });

  it('defines 7 core stages with visible item counts [10, 10, 10, 10, 9, 9, 9]', () => {
    expect(CORE_STAGES).toHaveLength(7);
    expect(CORE_STAGE_ORDER).toEqual([
      'created',
      'working',
      'approval',
      'payment',
      'paid',
      'delivery',
      'delivered',
    ]);

    const itemCounts = CORE_STAGE_ORDER.map((id) => scenarios[id].items.length);
    const displayCounts = CORE_STAGE_ORDER.map(
      (id) => scenarios[id].displayItems.length,
    );
    expect(itemCounts).toEqual([10, 10, 10, 10, 9, 9, 9]);
    expect(displayCounts).toEqual([10, 10, 10, 10, 9, 9, 9]);
  });

  it('opens on payment by default with 9/10, 131 786 ₽, item #10 first, and working PDF URL', () => {
    expect(DEFAULT_SCENARIO_ID).toBe('payment');

    const defaultScenario = scenarios[DEFAULT_SCENARIO_ID];
    expect(defaultScenario.isDefault).toBe(true);
    expect(defaultScenario.stageLabel).toBe('Ждет оплаты');
    expect(defaultScenario.headline).toBe('Подобрано 9 из 10 позиций');
    expect(defaultScenario.paymentStatus).toBe('unpaid');
    expect(defaultScenario.billStatusLabel).toBe('Счёт не оплачен');
    expect(defaultScenario.summary.matchedCount).toBe(9);
    expect(defaultScenario.summary.pendingCount).toBe(1);
    expect(defaultScenario.summary.totalKopecks).toBe(13178600);
    expect(defaultScenario.displayItems[0]?.id).toBe(10);
    expect(defaultScenario.items[0]?.id).toBe(1);
    expect(defaultScenario.items[9]?.id).toBe(10);
    expect(defaultScenario.lead.linkText).toBe('тройник из строки № 10');
    expect(defaultScenario.lead.linkItemId).toBe(10);
    expect(defaultScenario.invoice.availability).toBe('available');
    expect(defaultScenario.invoice.number).toBe('DEMO-853933');
    expect(defaultScenario.invoice.url).toBe(
      '/plazma-online-client/materials/invoice-demo.pdf',
    );
    expect(defaultScenario.history).toHaveLength(4);
  });

  it('hides prices and PDF on created and working stages without showing 0 ₽ or old warnings', () => {
    for (const id of ['created', 'working'] as const) {
      const s = scenarios[id];
      expect(s.showPrices).toBe(false);
      expect(s.summary.matchedCount).toBe(0);
      expect(s.summary.pendingCount).toBe(10);
      expect(s.summary.totalKopecks).toBe(0);
      expect(s.paymentStatus).toBe('not_issued');
      expect(s.invoice.availability).toBe('not_issued');
      expect(s.invoice.url).toBeNull();
      expect(s.shippingButtonLabel).toBeNull();
      expect(s.lead.before).not.toContain('Стоимость пока неизвестна');
    }

    expect(scenarios.created.isRequestedOnly).toBe(true);
    expect(scenarios.created.eyebrow).toBe('');
    expect(scenarios.created.headline).toBe('Мы приняли вашу заявку');
    expect(scenarios.created.lead.before).toBe(
      'Менеджер начнёт подбор по всем 10 позициям. От вас пока ничего не требуется.',
    );
    expect(scenarios.working.isRequestedOnly).toBe(false);
    expect(scenarios.working.headline).toBe('Подбираем товары');

    const returnedScenarios = buildOrderScenarios(RAW_ORDER, {
      returnedToWork: true,
    });
    expect(returnedScenarios.working.lead.before).toContain(
      'Вы вернули предложение на доработку',
    );
    expect(returnedScenarios.working.history.map((e) => e.title)).toContain(
      'Возвращено в работу',
    );
  });

  it('exposes PDF and 9-item approval on approval stage with first invoice log entry at stage 2', () => {
    const approval = scenarios.approval;
    expect(approval.stageLabel).toBe('На согласовании');
    expect(approval.headline).toBe('Проверьте 9 позиций');
    expect(approval.proposalState).toBe('pending_approval');
    expect(approval.paymentStatus).toBe('unpaid');
    expect(approval.billStatusLabel).toBe('Счёт на согласовании');
    expect(approval.invoice.availability).toBe('available');
    expect(approval.invoice.url).toBe(
      '/plazma-online-client/materials/invoice-demo.pdf',
    );
    expect(approval.displayItems[0]?.id).toBe(10);
    expect(approval.history).toHaveLength(3);
    expect(approval.history[2]?.title).toBe('На согласовании');
    expect(approval.history[2]?.detail).toContain('DEMO-853933');
  });

  it('excludes item #10 completely on paid, delivery, and delivered stages', () => {
    for (const id of ['paid', 'delivery', 'delivered'] as const) {
      const s = scenarios[id];
      expect(s.paymentStatus).toBe('paid');
      expect(s.billStatusLabel).toBe('Счёт оплачен');
      expect(s.items).toHaveLength(9);
      expect(s.displayItems).toHaveLength(9);
      expect(s.items.some((item) => item.id === 10)).toBe(false);
      expect(s.summary.totalCount).toBe(9);
      expect(s.summary.matchedCount).toBe(9);
      expect(s.summary.pendingCount).toBe(0);
      expect(s.summary.totalKopecks).toBe(13178600);
      expect(s.invoice.availability).toBe('available');
      expect(s.billSubline).toBe(
        'В учебном PDF указан статус на момент выставления счёта.',
      );
      expect(s.headline).not.toContain('9 из 10');
    }

    expect(scenarios.paid.listHeading).toBe('Оплаченные позиции');
    expect(scenarios.delivery.listHeading).toBe('Состав доставки');
    expect(scenarios.delivered.listHeading).toBe('Полученные товары');
    expect(scenarios.delivered.pdfNote).toBe('Архивный документ');
  });

  it('preserves V1 interactive analog approval transitions (pending -> approved -> rejected)', () => {
    const pendingAnalog = scenarios.analog_approval;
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
    expect(approvedAnalog.proposalState).toBe('ready');
    expect(approvedAnalog.paymentStatus).toBe('not_issued');
    expect(approvedAnalog.summary.matchedCount).toBe(10);
    expect(approvedAnalog.summary.matchedPercent).toBe(100);
    expect(approvedAnalog.summary.totalKopecks).toBe(13178600 + 162000 * 4);
    expect(approvedAnalog.invoice.availability).toBe('pending_reissue');
    expect(approvedAnalog.revisions).toHaveLength(2);
    expect(approvedAnalog.revisions[0]?.status).toBe('superseded');
    expect(approvedAnalog.revisions[1]?.deltaKopecks).toBe(648000);

    const rejectedAnalog = buildOrderScenarios(RAW_ORDER, {
      analogDecision: 'rejected',
    }).analog_approval;
    expect(rejectedAnalog.summary.matchedCount).toBe(9);
    expect(rejectedAnalog.summary.pendingCount).toBe(1);
    expect(rejectedAnalog.summary.totalKopecks).toBe(13178600);
    expect(rejectedAnalog.invoice.availability).toBe('available');
  });

  it('preserves V1 item_unavailable and ready_demo extra scenarios', () => {
    const unavailableScenario = scenarios.item_unavailable;
    expect(unavailableScenario.proposalState).toBe('ready');
    expect(unavailableScenario.paymentStatus).toBe('unpaid');
    expect(unavailableScenario.summary.matchedCount).toBe(9);
    expect(unavailableScenario.summary.unavailableCount).toBe(1);
    expect(unavailableScenario.summary.resolvedPercent).toBe(100);
    expect(unavailableScenario.billSubline).toContain(
      'на момент выставления счёта',
    );
    const item10Unavail = unavailableScenario.items.find((i) => i.id === 10);
    expect(item10Unavail && isUnavailableItem(item10Unavail)).toBe(true);

    const readyScenario = scenarios.ready_demo;
    expect(readyScenario.proposalState).toBe('ready');
    expect(readyScenario.paymentStatus).toBe('not_issued');
    expect(readyScenario.summary.matchedCount).toBe(10);
    expect(readyScenario.summary.totalKopecks).toBe(13758600);
    expect(readyScenario.invoice.availability).toBe('pending_reissue');
    expect(readyScenario.invoice.url).toBeNull();
    const item10Ready = readyScenario.items.find((i) => i.id === 10);
    expect(item10Ready && isMatchedItem(item10Ready) && item10Ready.isDemoMock).toBe(
      true,
    );
  });

  it('does not expose technical filenames or invalid SN4 phrasing in buyer-facing text', () => {
    expect(SCENARIO_ORDER).toHaveLength(10);
    for (const id of SCENARIO_ORDER) {
      const s = scenarios[id];
      const textFields = [
        s.stageLabel,
        s.eyebrow,
        s.headline,
        s.lead.before,
        s.lead.linkText ?? '',
        s.lead.after ?? '',
        s.billStatusLabel,
        s.billSubline ?? '',
        s.footnote,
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
});
