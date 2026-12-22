import rawOrderJson from './order.json';
import type {
  AnalogApprovalItem,
  AnalogDecision,
  HistoryEvent,
  MatchedOrderItem,
  OfferRevision,
  OrderItem,
  OrderScenario,
  PendingOrderItem,
  RawOrderData,
  ScenarioId,
  StageDefinition,
  UnavailableOrderItem,
} from '../types/order';
import { calculateOrderSummary, isMatchedItem } from '../utils/orderCalculations';
import { formatPositionCount, resolvePublicAssetUrl } from '../utils/format';
import { parseRawOrder, type ParseOrderResult } from '../utils/orderSchema';

export const RAW_ORDER_RESULT: ParseOrderResult = parseRawOrder(rawOrderJson);
export const RAW_ORDER: RawOrderData = rawOrderJson as RawOrderData;

export const DEFAULT_SCENARIO_ID: ScenarioId = 'partial_unpaid';

export const PROCESSING_STAGES: readonly StageDefinition[] = [
  {
    id: 'received',
    stepNumber: 1,
    label: 'Заявка получена',
    shortLabel: 'Получена',
    description: 'Позиции приняты в работу',
  },
  {
    id: 'matching',
    stepNumber: 2,
    label: 'Подбираем товары',
    shortLabel: 'Подбор',
    description: 'Ищем аналоги и цены',
  },
  {
    id: 'partially_matched',
    stepNumber: 3,
    label: 'Часть подобрана',
    shortLabel: 'Часть подобрана',
    description: 'Есть счёт по части строк',
  },
  {
    id: 'ready',
    stepNumber: 4,
    label: 'Предложение готово',
    shortLabel: 'Готово',
    description: 'Обработаны все 10 позиций',
  },
];

const VAT_NOTE = 'Отдельное начисление НДС не предусмотрено.';
const OFFER_VALIDITY_NOTE = 'Цены актуальны 3 рабочих дня (учебные данные).';
const PAID_VALIDITY_NOTE = 'Цены зафиксированы по оплаченному счёту.';

const ANALOG_UNIT_PRICE_KOPECKS = 162000;
const ANALOG_SUPPLIER_NAME =
  'Тройник ПВХ Ostendorf KG DN160/110, 45°, класс жёсткости SN8 (усиленный)';
const ANALOG_SKU = 'DEMO-010A';
const ANALOG_ETA = '5-7 рабочих дней после оплаты';

const BASE_HISTORY_RECEIVED: HistoryEvent = {
  id: 'ev-received',
  timestamp: 'Сегодня, 09:15',
  title: 'Заявка № 853933 зарегистрирована',
  detail: 'В учётную систему поступило 10 товарных позиций от ООО Учебный покупатель.',
  actor: 'Система',
  tone: 'neutral',
};

const BASE_HISTORY_MATCHING: HistoryEvent = {
  id: 'ev-matching',
  timestamp: 'Сегодня, 09:28',
  title: 'Начат подбор предложений у поставщиков',
  detail: 'Менеджер проверяет наличие труб и фитингов DN110/DN160 на складах.',
  actor: 'Менеджер',
  tone: 'info',
};

const BASE_HISTORY_PARTIAL: HistoryEvent = {
  id: 'ev-partial',
  timestamp: 'Сегодня, 10:05',
  title: 'Подобрано 9 из 10 позиций на 131 786 ₽',
  detail: 'Сформирован предварительный счёт DEMO-853933. Позиция № 10 остаётся в подборе.',
  actor: 'Менеджер',
  tone: 'success',
};

function toEarlyPendingItems(
  items: readonly OrderItem[],
  pendingMode: 'queued' | 'searching',
): PendingOrderItem[] {
  return items.map((item) => ({
    id: item.id,
    clientName: item.clientName,
    supplierName: null,
    supplierSku: null,
    quantity: item.quantity,
    unit: item.unit,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status: 'pending',
    pendingMode,
  }));
}

function cloneBaseItems(items: readonly OrderItem[]): OrderItem[] {
  return items.map((item) => {
    if (isMatchedItem(item)) {
      return { ...item };
    }
    return {
      ...item,
      pendingMode: 'awaiting_match',
    };
  });
}

function buildAnalogScenarioItems(
  items: readonly OrderItem[],
  decision: AnalogDecision,
): OrderItem[] {
  return items.map((item) => {
    if (isMatchedItem(item)) {
      return { ...item };
    }

    if (decision === 'approved') {
      const approvedItem: MatchedOrderItem = {
        id: item.id,
        clientName: item.clientName,
        supplierName: ANALOG_SUPPLIER_NAME,
        supplierSku: ANALOG_SKU,
        quantity: item.quantity,
        unit: item.unit,
        unitPriceKopecks: ANALOG_UNIT_PRICE_KOPECKS,
        lineTotalKopecks: ANALOG_UNIT_PRICE_KOPECKS * item.quantity,
        shippingEta: ANALOG_ETA,
        status: 'matched',
        isDemoMock: true,
        approvedAnalogNote: 'Замена на SN8 (Ostendorf) согласована покупателем',
      };
      return approvedItem;
    }

    if (decision === 'rejected') {
      const rejectedItem: PendingOrderItem = {
        id: item.id,
        clientName: item.clientName,
        supplierName: null,
        supplierSku: null,
        quantity: item.quantity,
        unit: item.unit,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'pending',
        pendingMode: 'analog_rejected',
      };
      return rejectedItem;
    }

    const proposal: AnalogApprovalItem = {
      id: item.id,
      clientName: item.clientName,
      supplierName: ANALOG_SUPPLIER_NAME,
      supplierSku: ANALOG_SKU,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceKopecks: ANALOG_UNIT_PRICE_KOPECKS,
      lineTotalKopecks: ANALOG_UNIT_PRICE_KOPECKS * item.quantity,
      shippingEta: ANALOG_ETA,
      status: 'needs_approval',
      isDemoMock: true,
      analogDiffs: [
        {
          label: 'Класс жёсткости',
          requested: 'Не указан в позиции (в трубах заявки — SN4)',
          offered: 'SN8 (усиленный, выдерживает выше нагрузку)',
        },
        {
          label: 'Производитель',
          requested: 'Не указан',
          offered: 'Ostendorf (серия KG)',
        },
      ],
    };
    return proposal;
  });
}

function buildUnavailableScenarioItems(items: readonly OrderItem[]): OrderItem[] {
  return items.map((item) => {
    if (isMatchedItem(item)) {
      return { ...item };
    }

    const unavailableItem: UnavailableOrderItem = {
      id: item.id,
      clientName: item.clientName,
      supplierName: null,
      supplierSku: null,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
      status: 'unavailable',
      unavailableReason:
        'Нет в наличии у поставщиков, ближайшая поставка не подтверждена.',
      isDemoMock: true,
    };
    return unavailableItem;
  });
}

function buildDemoAllMatchedItems(items: readonly OrderItem[]): MatchedOrderItem[] {
  return items.map((item) => {
    if (isMatchedItem(item)) {
      return { ...item };
    }

    const unitPriceKopecks = 145000;
    return {
      id: item.id,
      clientName: item.clientName,
      supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
      supplierSku: 'DEMO-010',
      quantity: item.quantity,
      unit: item.unit,
      unitPriceKopecks,
      lineTotalKopecks: unitPriceKopecks * item.quantity,
      shippingEta: '5-7 рабочих дней после оплаты',
      status: 'matched',
      isDemoMock: true,
    };
  });
}

function formatPendingItemsClause(pendingItems: readonly PendingOrderItem[]): string {
  if (pendingItems.length === 0) {
    return '';
  }

  return pendingItems
    .map((item) => `${item.clientName} (${item.quantity}\u00A0${item.unit})`)
    .join(', ');
}

export interface BuildScenariosOptions {
  baseUrl?: string;
  analogDecision?: AnalogDecision;
  /** Включать ли синтетическое событие решения в базовую историю (App добавляет его хронологически). */
  includeDecisionHistory?: boolean;
}

export function buildOrderScenarios(
  rawOrder: RawOrderData = RAW_ORDER,
  options: BuildScenariosOptions = {},
): Record<ScenarioId, OrderScenario> {
  const {
    baseUrl,
    analogDecision = 'pending',
    includeDecisionHistory = true,
  } = options;
  const invoiceAssetUrl = resolvePublicAssetUrl(rawOrder.invoice.url, baseUrl);

  // 1. Заявка получена (0 из 10)
  const receivedItems = toEarlyPendingItems(rawOrder.items, 'queued');
  const receivedSummary = calculateOrderSummary(receivedItems);

  // 2. Подбираем товары (0 из 10)
  const matchingItems = toEarlyPendingItems(rawOrder.items, 'searching');
  const matchingSummary = calculateOrderSummary(matchingItems);

  // 3. Основной сценарий из учебных данных (9 из 10, не оплачен)
  const partialItems = cloneBaseItems(rawOrder.items);
  const partialSummary = calculateOrderSummary(partialItems);
  const pendingClause = formatPendingItemsClause(partialSummary.pendingItems);

  // 4. Независимость оплаты: счёт на 9 позиций оплачен, 10-я всё ещё в подборе
  const partialPaidItems = cloneBaseItems(rawOrder.items);
  const partialPaidSummary = calculateOrderSummary(partialPaidItems);

  // 5. Согласование аналога по позиции № 10 (интерактивный демо-сценарий)
  const analogItems = buildAnalogScenarioItems(rawOrder.items, analogDecision);
  const analogSummary = calculateOrderSummary(analogItems);

  // 6. Позиция № 10 недоступна — подбор завершён, 9 позиций идут в итоговый счёт
  const unavailableItems = buildUnavailableScenarioItems(rawOrder.items);
  const unavailableSummary = calculateOrderSummary(unavailableItems);

  // 7. Демо-сценарий: все 10 позиций подобраны (новый счёт ещё не выпущен)
  const readyDemoItems = buildDemoAllMatchedItems(rawOrder.items);
  const readyDemoSummary = calculateOrderSummary(readyDemoItems);

  const baseRevisionActive: OfferRevision = {
    version: 1,
    invoiceNumber: rawOrder.invoice.number,
    matchedCount: partialSummary.matchedCount,
    totalCount: partialSummary.totalCount,
    totalKopecks: partialSummary.totalKopecks,
    status: 'active',
    statusLabel: 'Актуальный',
    changeNote: 'Первичный счёт по 9 подобранным позициям',
    pdfUrl: invoiceAssetUrl,
    pdfFilename: rawOrder.invoice.filename,
  };

  const baseRevisionSuperseded: OfferRevision = {
    ...baseRevisionActive,
    status: 'superseded',
    statusLabel: 'Заменён',
    changeNote: 'Исходный счёт на 9 позиций (архив PDF)',
  };

  const analogScenario: OrderScenario =
    analogDecision === 'approved'
      ? {
          id: 'analog_approval',
          group: 'b2b_extended',
          shortLabel: '5. Согласование аналога (демо)',
          switcherHint: 'Аналог согласован · 10 из 10',
          isDefault: false,
          isDemoVariant: true,
          orderNumber: rawOrder.number,
          payer: rawOrder.payer,
          stage: 'ready',
          paymentStatus: 'not_issued',
          actionRequired: false,
          actionBadgeLabel: 'Замена согласована · ждём новый счёт',
          headline: 'Аналог по позиции № 10 согласован — все 10 позиций подтверждены',
          statusDetail:
            'Вы подтвердили замену на усиленный тройник Ostendorf SN8 (+6 480 ₽). Итоговая сумма пересчитана с учётом всех 10 позиций.',
          nextStepText: 'Менеджер выпустит обновлённый PDF-счёт на все 10 позиций.',
          buyerGuidance:
            'Все позиции согласованы. При необходимости вы можете пересмотреть решение прямо в строке № 10.',
          vatNote: VAT_NOTE,
          offerValidityNote: OFFER_VALIDITY_NOTE,
          items: analogItems,
          summary: analogSummary,
          invoice: {
            availability: 'pending_reissue',
            number: null,
            filename: null,
            url: null,
            includedItemCount: analogSummary.matchedCount,
            isTraining: rawOrder.invoice.isTraining,
            note: 'После согласования замены формируется новый счёт на 10 позиций (138 266 ₽). Исходный учебный PDF DEMO-853933 оформлен только на 9 позиций и здесь не подставляется.',
          },
          revisions: [
            baseRevisionSuperseded,
            {
              version: 2,
              invoiceNumber: null,
              matchedCount: analogSummary.matchedCount,
              totalCount: analogSummary.totalCount,
              totalKopecks: analogSummary.totalKopecks,
              status: 'active',
              statusLabel: 'Актуальный',
              changeNote: 'Добавлена поз. № 10 (Ostendorf SN8), PDF формируется',
              deltaKopecks:
                analogSummary.totalKopecks - partialSummary.totalKopecks,
            },
          ],
          history: [
            BASE_HISTORY_RECEIVED,
            BASE_HISTORY_MATCHING,
            BASE_HISTORY_PARTIAL,
            {
              id: 'ev-analog-offered',
              timestamp: 'Сегодня, 10:22',
              title: 'Предложен аналог по позиции № 10',
              detail:
                'Тройник Ostendorf KG DN160/110 45° (усиленный класс SN8), 6 480 ₽.',
              actor: 'Менеджер',
              tone: 'warning',
            },
            ...(includeDecisionHistory
              ? [
                  {
                    id: 'ev-analog-approved',
                    timestamp: 'Только что',
                    title: 'Покупатель согласовал замену',
                    detail:
                      'Позиция № 10 включена в итоговый состав (10 из 10, 138 266 ₽).',
                    actor: 'Покупатель',
                    tone: 'success' as const,
                  },
                ]
              : []),
          ],
          focusItemId: 10,
          focusItemLabel: 'Перейти к позиции № 10',
        }
      : analogDecision === 'rejected'
        ? {
            id: 'analog_approval',
            group: 'b2b_extended',
            shortLabel: '5. Согласование аналога (демо)',
            switcherHint: 'Замена отклонена · ищем другой вариант',
            isDefault: false,
            isDemoVariant: true,
            orderNumber: rawOrder.number,
            payer: rawOrder.payer,
            stage: 'partially_matched',
            paymentStatus: rawOrder.paymentStatus,
            actionRequired: false,
            actionBadgeLabel: 'Подбираем другой вариант',
            headline: 'Аналог по позиции № 10 отклонён — ищем более доступный вариант',
            statusDetail:
              'Вы отклонили усиленный аналог Ostendorf SN8. 9 подобранных позиций остаются в счёте DEMO-853933 (131 786 ₽).',
            nextStepText: 'Менеджер подберёт другой вариант по позиции № 10.',
            buyerGuidance:
              'Счёт на 9 позиций остаётся действительным. При желании вы можете вернуть аналог на рассмотрение в строке № 10.',
            vatNote: VAT_NOTE,
            offerValidityNote: OFFER_VALIDITY_NOTE,
            items: analogItems,
            summary: analogSummary,
            invoice: {
              availability: 'available',
              number: rawOrder.invoice.number,
              filename: rawOrder.invoice.filename,
              url: invoiceAssetUrl,
              includedItemCount: analogSummary.matchedCount,
              isTraining: rawOrder.invoice.isTraining,
              note: rawOrder.invoice.note,
            },
            revisions: [baseRevisionActive],
            history: [
              BASE_HISTORY_RECEIVED,
              BASE_HISTORY_MATCHING,
              BASE_HISTORY_PARTIAL,
              {
                id: 'ev-analog-offered',
                timestamp: 'Сегодня, 10:22',
                title: 'Предложен аналог по позиции № 10',
                detail:
                  'Тройник Ostendorf KG DN160/110 45° (усиленный класс SN8), 6 480 ₽.',
                actor: 'Менеджер',
                tone: 'warning',
              },
              ...(includeDecisionHistory
                ? [
                    {
                      id: 'ev-analog-rejected',
                      timestamp: 'Только что',
                      title: 'Покупатель отклонил замену',
                      detail:
                        'Позиция № 10 возвращена менеджеру на повторный подбор.',
                      actor: 'Покупатель',
                      tone: 'info' as const,
                    },
                  ]
                : []),
            ],
            focusItemId: 10,
            focusItemLabel: 'Перейти к позиции № 10',
          }
        : {
            id: 'analog_approval',
            group: 'b2b_extended',
            shortLabel: '5. Согласование аналога (демо)',
            switcherHint: 'Требуется решение по замене № 10',
            isDefault: false,
            isDemoVariant: true,
            orderNumber: rawOrder.number,
            payer: rawOrder.payer,
            stage: 'partially_matched',
            paymentStatus: rawOrder.paymentStatus,
            actionRequired: true,
            actionBadgeLabel: 'Нужно согласовать замену',
            headline: 'Подобрано 9 из 10 позиций — по строке № 10 предложен аналог',
            statusDetail:
              'В позиции № 10 класс жёсткости не указан; стандартного варианта сейчас нет на складе, поэтому менеджер предложил усиленный аналог Ostendorf SN8 (+6 480 ₽). Позиция войдёт в итог только после вашего подтверждения.',
            nextStepText: 'После вашего решения обновим итоговую сумму и счёт.',
            buyerGuidance:
              'Сравните характеристики в строке № 10 и подтвердите или отклоните замену.',
            vatNote: VAT_NOTE,
            offerValidityNote: OFFER_VALIDITY_NOTE,
            items: analogItems,
            summary: analogSummary,
            invoice: {
              availability: 'available',
              number: rawOrder.invoice.number,
              filename: rawOrder.invoice.filename,
              url: invoiceAssetUrl,
              includedItemCount: analogSummary.matchedCount,
              isTraining: rawOrder.invoice.isTraining,
              note: rawOrder.invoice.note,
            },
            revisions: [
              {
                ...baseRevisionActive,
                changeNote: 'Действует до вашего решения по замене № 10',
              },
            ],
            history: [
              BASE_HISTORY_RECEIVED,
              BASE_HISTORY_MATCHING,
              BASE_HISTORY_PARTIAL,
              {
                id: 'ev-analog-offered',
                timestamp: 'Сегодня, 10:22',
                title: 'Требуется согласование аналога (позиция № 10)',
                detail: 'Предложен усиленный тройник Ostendorf SN8 за 6 480 ₽.',
                actor: 'Менеджер',
                tone: 'warning',
              },
            ],
            focusItemId: 10,
            focusItemLabel: 'Перейти к согласованию № 10',
          };

  return {
    received: {
      id: 'received',
      group: 'core',
      shortLabel: '1. Заявка получена',
      switcherHint: '0 из 10 · счёт не выставлен',
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stage: 'received',
      paymentStatus: 'not_issued',
      actionRequired: false,
      actionBadgeLabel: 'Действий не требуется',
      headline: `Заявка принята — ${formatPositionCount(receivedSummary.totalCount)} в очереди`,
      statusDetail:
        'Список товаров зарегистрирован в учётной системе. Предложения поставщиков и счёт пока не сформированы.',
      nextStepText: 'Менеджер начнёт подбор позиций у поставщиков.',
      buyerGuidance:
        'Сейчас действий не требуется — цены, сроки отгрузки и счёт появятся по мере обработки.',
      vatNote: VAT_NOTE,
      offerValidityNote: null,
      items: receivedItems,
      summary: receivedSummary,
      invoice: {
        availability: 'not_issued',
        number: null,
        filename: null,
        url: null,
        includedItemCount: 0,
        isTraining: rawOrder.invoice.isTraining,
        note: 'Счёт сформируется после подбора товаров и подтверждения цен.',
      },
      revisions: [],
      history: [BASE_HISTORY_RECEIVED],
      focusItemId: null,
      focusItemLabel: null,
    },

    matching: {
      id: 'matching',
      group: 'core',
      shortLabel: '2. Подбираем товары',
      switcherHint: 'Идёт подбор · счёт не выставлен',
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stage: 'matching',
      paymentStatus: 'not_issued',
      actionRequired: false,
      actionBadgeLabel: 'Ожидайте предложения',
      headline: 'Подбираем предложения поставщиков',
      statusDetail:
        'Проверяем наличие, аналоги, актуальные цены и сроки отгрузки по всем 10 строкам.',
      nextStepText: 'Как только подберём позиции, появится предварительный расчёт и счёт.',
      buyerGuidance: 'Действий пока не требуется — обновлять заявку не нужно.',
      vatNote: VAT_NOTE,
      offerValidityNote: null,
      items: matchingItems,
      summary: matchingSummary,
      invoice: {
        availability: 'not_issued',
        number: null,
        filename: null,
        url: null,
        includedItemCount: 0,
        isTraining: rawOrder.invoice.isTraining,
        note: 'Стоимость станет известна после подбора первых позиций.',
      },
      revisions: [],
      history: [BASE_HISTORY_RECEIVED, BASE_HISTORY_MATCHING],
      focusItemId: null,
      focusItemLabel: null,
    },

    partial_unpaid: {
      id: 'partial_unpaid',
      group: 'core',
      shortLabel: '3. Подобрано 9 из 10 · Не оплачен',
      switcherHint: 'Исходная учебная заявка',
      isDefault: true,
      isDemoVariant: false,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stage: 'partially_matched',
      paymentStatus: rawOrder.paymentStatus,
      actionRequired: true,
      actionBadgeLabel: 'Можно проверить и скачать счёт',
      headline: `Подобрано ${partialSummary.matchedCount} из ${partialSummary.totalCount} позиций`,
      statusDetail: `Ещё подбираем: ${pendingClause} — когда появится цена, общая сумма заявки изменится.`,
      nextStepText: 'Завершим подбор 10-й позиции и обновим предложение.',
      buyerGuidance:
        'Проверьте 9 подобранных позиций и скачайте счёт сейчас, либо дождитесь цены на последнюю позицию.',
      vatNote: VAT_NOTE,
      offerValidityNote: OFFER_VALIDITY_NOTE,
      items: partialItems,
      summary: partialSummary,
      invoice: {
        availability: 'available',
        number: rawOrder.invoice.number,
        filename: rawOrder.invoice.filename,
        url: invoiceAssetUrl,
        includedItemCount: partialSummary.matchedCount,
        isTraining: rawOrder.invoice.isTraining,
        note: rawOrder.invoice.note,
      },
      revisions: [baseRevisionActive],
      history: [BASE_HISTORY_RECEIVED, BASE_HISTORY_MATCHING, BASE_HISTORY_PARTIAL],
      focusItemId: partialSummary.pendingItems[0]?.id ?? null,
      focusItemLabel: 'Перейти к позиции № 10',
    },

    partial_paid: {
      id: 'partial_paid',
      group: 'core',
      shortLabel: '4. Подобрано 9 из 10 · Оплачен',
      switcherHint: 'Оплата отдельно от подбора',
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stage: 'partially_matched',
      paymentStatus: 'paid',
      actionRequired: false,
      actionBadgeLabel: 'Оплата получена · ждём 1 позицию',
      headline: 'Счёт на 9 позиций оплачен, 10-я позиция ещё в подборе',
      statusDetail: `Оплаченные 9 позиций переданы в подготовку к отгрузке. ${pendingClause} продолжаем подбирать независимо от оплаты.`,
      nextStepText:
        'Отгрузим оплаченные товары в срок и пришлём отдельный счёт по 10-й позиции.',
      buyerGuidance:
        'Действий не требуется — статус обработки и оплата отслеживаются раздельно.',
      vatNote: VAT_NOTE,
      offerValidityNote: PAID_VALIDITY_NOTE,
      items: partialPaidItems,
      summary: partialPaidSummary,
      invoice: {
        availability: 'available',
        number: rawOrder.invoice.number,
        filename: rawOrder.invoice.filename,
        url: invoiceAssetUrl,
        includedItemCount: partialPaidSummary.matchedCount,
        isTraining: rawOrder.invoice.isTraining,
        note: rawOrder.invoice.note,
        secondaryNote:
          'В файле PDF зафиксирован статус на момент выставления счёта.',
      },
      revisions: [
        {
          ...baseRevisionActive,
          status: 'paid',
          statusLabel: 'Оплачен',
          changeNote:
            'Оплаченный счёт не перезаписывается; на поз. № 10 выйдет доп. счёт № 2',
        },
      ],
      history: [
        BASE_HISTORY_RECEIVED,
        BASE_HISTORY_MATCHING,
        BASE_HISTORY_PARTIAL,
        {
          id: 'ev-paid',
          timestamp: 'Сегодня, 10:40',
          title: 'Поступила оплата по счёту DEMO-853933 (131 786 ₽)',
          detail: '9 позиций переданы в комплектацию к отгрузке; позиция № 10 остаётся в подборе.',
          actor: 'Бухгалтерия',
          tone: 'success',
        },
      ],
      focusItemId: partialPaidSummary.pendingItems[0]?.id ?? null,
      focusItemLabel: 'Перейти к позиции № 10',
    },

    analog_approval: analogScenario,

    item_unavailable: {
      id: 'item_unavailable',
      group: 'b2b_extended',
      shortLabel: '6. Товар недоступен · 9 из 10 (демо)',
      switcherHint: 'Подбор завершён, № 10 нет у поставщиков',
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stage: 'ready',
      paymentStatus: rawOrder.paymentStatus,
      actionRequired: true,
      actionBadgeLabel: 'Итоговый счёт на 9 позиций готов',
      headline: 'Подбор завершён: 9 позиций доступны, 1 позиция отсутствует',
      statusDetail:
        'По позиции № 10 (Тройник DN160/110 45°, 4 шт.) нет остатков у поставщиков. Подбор закрыт — сумма 131 786 ₽ по 9 доступным позициям окончательная.',
      nextStepText: 'После оплаты счёта DEMO-853933 запустим отгрузку 9 позиций.',
      buyerGuidance:
        'Проверьте доступные 9 позиций и скачайте итоговый счёт. Ожидать доподбор по 10-й строке не нужно.',
      vatNote: VAT_NOTE,
      offerValidityNote: OFFER_VALIDITY_NOTE,
      items: unavailableItems,
      summary: unavailableSummary,
      invoice: {
        availability: 'available',
        number: rawOrder.invoice.number,
        filename: rawOrder.invoice.filename,
        url: invoiceAssetUrl,
        includedItemCount: unavailableSummary.matchedCount,
        isTraining: rawOrder.invoice.isTraining,
        note: rawOrder.invoice.note,
        secondaryNote:
          'В файле PDF зафиксирована формулировка на момент выставления счёта (9 позиций на 131 786 ₽); закрытие 10-й позиции как недоступной на состав и сумму счёта не влияет.',
      },
      revisions: [
        {
          ...baseRevisionActive,
          changeNote: 'Финальный счёт по 9 доступным позициям (поз. № 10 снята)',
        },
      ],
      history: [
        BASE_HISTORY_RECEIVED,
        BASE_HISTORY_MATCHING,
        BASE_HISTORY_PARTIAL,
        {
          id: 'ev-unavailable',
          timestamp: 'Сегодня, 10:35',
          title: 'Позиция № 10 закрыта как недоступная',
          detail: 'Нет в наличии у поставщиков. Итоговый состав зафиксирован на 9 позициях (131 786 ₽).',
          actor: 'Менеджер',
          tone: 'neutral',
        },
      ],
      focusItemId: 10,
      focusItemLabel: 'Показать отсутствующую № 10',
    },

    ready_demo: {
      id: 'ready_demo',
      group: 'b2b_extended',
      shortLabel: '7. Предложение готово · 10 из 10 (демо)',
      switcherHint: 'Условная цена 10-й строки · нужен новый счёт',
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stage: 'ready',
      paymentStatus: 'not_issued',
      actionRequired: true,
      actionBadgeLabel: 'Проверьте итоговый состав',
      headline: 'Подобраны все 10 позиций',
      statusDetail:
        'Демо-сценарий: для позиции № 10 добавлена условная цена (1 450 ₽ × 4 шт. = 5 800 ₽), сумма пересчитана по полному составу.',
      nextStepText:
        'После подтверждения состава будет выставлен новый счёт на все 10 позиций.',
      buyerGuidance:
        'Проверьте итоговый состав, аналоги поставщика и сроки отгрузки перед выпуском обновлённого счёта.',
      vatNote: VAT_NOTE,
      offerValidityNote: OFFER_VALIDITY_NOTE,
      items: readyDemoItems,
      summary: readyDemoSummary,
      invoice: {
        availability: 'pending_reissue',
        number: null,
        filename: null,
        url: null,
        includedItemCount: readyDemoSummary.matchedCount,
        isTraining: rawOrder.invoice.isTraining,
        note: 'Обновлённый счёт на 10 позиций ещё не выставлен. Учебный PDF DEMO-853933 оформлен только на 9 позиций (131 786 ₽) и здесь намеренно не подставляется.',
      },
      revisions: [
        baseRevisionSuperseded,
        {
          version: 2,
          invoiceNumber: null,
          matchedCount: readyDemoSummary.matchedCount,
          totalCount: readyDemoSummary.totalCount,
          totalKopecks: readyDemoSummary.totalKopecks,
          status: 'active',
          statusLabel: 'Актуальный',
          changeNote: 'Добавлена поз. № 10 (демо-подбор), PDF формируется',
          deltaKopecks:
            readyDemoSummary.totalKopecks - partialSummary.totalKopecks,
        },
      ],
      history: [
        BASE_HISTORY_RECEIVED,
        BASE_HISTORY_MATCHING,
        BASE_HISTORY_PARTIAL,
        {
          id: 'ev-ready',
          timestamp: 'Сегодня, 10:50',
          title: 'Подобрана последняя позиция № 10 (демо)',
          detail: 'Предложение готово по всем 10 строкам на 137 586 ₽; ожидает выпуска нового счёта.',
          actor: 'Менеджер',
          tone: 'success',
        },
      ],
      focusItemId: 10,
      focusItemLabel: 'Показать позицию № 10',
    },
  };
}

export const SCENARIO_ORDER: readonly ScenarioId[] = [
  'received',
  'matching',
  'partial_unpaid',
  'partial_paid',
  'analog_approval',
  'item_unavailable',
  'ready_demo',
];
