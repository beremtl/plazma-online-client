import rawOrderJson from './order.json';
import type {
  AnalogApprovalItem,
  AnalogDecision,
  CoreStageDefinition,
  CoreStageId,
  ExtraDemoId,
  HistoryEvent,
  MatchedOrderItem,
  OfferRevision,
  OrderItem,
  OrderScenario,
  PendingOrderItem,
  RawOrderData,
  ScenarioId,
  UnavailableOrderItem,
} from '../types/order';
import {
  calculateOrderSummary,
  isMatchedItem,
} from '../utils/orderCalculations';
import { resolvePublicAssetUrl } from '../utils/format';
import { parseRawOrder, type ParseOrderResult } from '../utils/orderSchema';

export const RAW_ORDER_RESULT: ParseOrderResult = parseRawOrder(rawOrderJson);
export const RAW_ORDER: RawOrderData = rawOrderJson as RawOrderData;

export const DEFAULT_SCENARIO_ID: CoreStageId = 'payment';

export const CORE_STAGES: readonly CoreStageDefinition[] = [
  { id: 'created', index: 0, label: 'Создана' },
  { id: 'working', index: 1, label: 'В работе' },
  { id: 'approval', index: 2, label: 'На согласовании' },
  { id: 'payment', index: 3, label: 'Ждет оплаты' },
  { id: 'paid', index: 4, label: 'Оплачено' },
  { id: 'delivery', index: 5, label: 'Передано в доставку' },
  { id: 'delivered', index: 6, label: 'Доставлено' },
];

export const CORE_STAGE_ORDER: readonly CoreStageId[] = CORE_STAGES.map(
  (s) => s.id,
);

export const EXTRA_DEMO_ORDER: readonly ExtraDemoId[] = [
  'analog_approval',
  'item_unavailable',
  'ready_demo',
];

export const SCENARIO_ORDER: readonly ScenarioId[] = [
  ...CORE_STAGE_ORDER,
  ...EXTRA_DEMO_ORDER,
];

export const EXTRA_DEMO_META: Record<
  ExtraDemoId,
  { label: string; hint: string }
> = {
  analog_approval: {
    label: 'Согласование аналога',
    hint: 'Замена поз. № 10 на Ostendorf SN8 (+6 480 ₽)',
  },
  item_unavailable: {
    label: 'Товар недоступен',
    hint: 'Подбор закрыт · 9 из 10 в счёте',
  },
  ready_demo: {
    label: 'Предложение 10 из 10',
    hint: 'Условная цена поз. № 10 · новый счёт',
  },
};

const VAT_NOTE = 'Отдельное начисление НДС не предусмотрено.';
const BASE_FOOTNOTE =
  'Учебные данные. Реальные платежи и отправка товаров недоступны.';
const SHIPPING_FOOTNOTE = `Сроки отгрузки указаны после оплаты. ${BASE_FOOTNOTE}`;
const PDF_SNAPSHOT_SUBLINE =
  'В учебном PDF указан статус на момент выставления счёта.';

const ANALOG_UNIT_PRICE_KOPECKS = 162000;
const ANALOG_SUPPLIER_NAME =
  'Тройник ПВХ Ostendorf KG DN160/110, 45°, класс жёсткости SN8 (усиленный)';
const ANALOG_SKU = 'DEMO-010A';
const ANALOG_ETA = '5-7 рабочих дней после оплаты';

const CORE_LOG_TEXTS: readonly string[] = [
  'Заявка на 10 позиций зарегистрирована.',
  'Менеджер проверяет наличие, цены и сроки у поставщиков.',
  'Счёт DEMO-853933 на 9 позиций на сумму 131 786 ₽ передан на согласование.',
  'Предложение согласовано. Счёт ожидает оплаты.',
  'Поступила оплата за 9 позиций. Началась подготовка к отгрузке.',
  'Товары по счёту переданы перевозчику.',
  'Покупатель получил все 9 позиций по счёту.',
];

function buildCoreHistory(
  stageIndex: number,
  returnedToWork = false,
): HistoryEvent[] {
  const events: HistoryEvent[] = CORE_STAGES.slice(0, stageIndex + 1).map(
    (stageDef, idx) => ({
      id: `ev-stage-${stageDef.id}`,
      title: stageDef.label,
      detail: CORE_LOG_TEXTS[idx] ?? '',
    }),
  );

  if (stageIndex === 1 && returnedToWork) {
    events.push({
      id: 'ev-returned-to-work',
      title: 'Возвращено в работу',
      detail: 'Покупатель попросил пересмотреть предложение.',
    });
  }

  return events;
}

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

function cloneMatchedOnly(items: readonly OrderItem[]): MatchedOrderItem[] {
  return items.filter(isMatchedItem).map((item) => ({ ...item }));
}

function moveUnmatchedFirst(items: readonly OrderItem[]): OrderItem[] {
  const unmatched = items.filter((item) => !isMatchedItem(item));
  const matched = items.filter(isMatchedItem);
  return [...unmatched, ...matched];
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

function buildDemoAllMatchedItems(
  items: readonly OrderItem[],
): MatchedOrderItem[] {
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

export interface BuildScenariosOptions {
  baseUrl?: string;
  analogDecision?: AnalogDecision;
  returnedToWork?: boolean;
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
    returnedToWork = false,
    includeDecisionHistory = true,
  } = options;
  const invoiceAssetUrl = resolvePublicAssetUrl(rawOrder.invoice.url, baseUrl);

  // Базовые наборы строк
  const createdItems = toEarlyPendingItems(rawOrder.items, 'queued');
  const createdSummary = calculateOrderSummary(createdItems);

  const workingItems = toEarlyPendingItems(rawOrder.items, 'searching');
  const workingSummary = calculateOrderSummary(workingItems);

  const partialItems = cloneBaseItems(rawOrder.items);
  const partialDisplayItems = moveUnmatchedFirst(partialItems);
  const partialSummary = calculateOrderSummary(partialItems);

  // Постоплатный состав — строго позиции счёта (9 matched строк)
  const paidInvoiceItems = cloneMatchedOnly(rawOrder.items);
  const paidInvoiceSummary = calculateOrderSummary(paidInvoiceItems);

  // Дополнительные B2B-сценарии (V1)
  const analogItems = buildAnalogScenarioItems(rawOrder.items, analogDecision);
  const analogDisplayItems =
    analogDecision === 'approved'
      ? [...analogItems]
      : moveUnmatchedFirst(analogItems);
  const analogSummary = calculateOrderSummary(analogItems);

  const unavailableItems = buildUnavailableScenarioItems(rawOrder.items);
  const unavailableDisplayItems = moveUnmatchedFirst(unavailableItems);
  const unavailableSummary = calculateOrderSummary(unavailableItems);

  const readyDemoItems = buildDemoAllMatchedItems(rawOrder.items);
  const readyDemoSummary = calculateOrderSummary(readyDemoItems);

  const availableInvoice = {
    availability: 'available' as const,
    number: rawOrder.invoice.number,
    filename: rawOrder.invoice.filename,
    url: invoiceAssetUrl,
    includedItemCount: partialSummary.matchedCount,
    isTraining: rawOrder.invoice.isTraining,
    note: rawOrder.invoice.note,
  };

  const notIssuedInvoice = {
    availability: 'not_issued' as const,
    number: null,
    filename: null,
    url: null,
    includedItemCount: 0,
    isTraining: rawOrder.invoice.isTraining,
    note: 'Счёт появится на этапе согласования.',
  };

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
          kind: 'extra_demo',
          coreStageIndex: null,
          contextStageIndex: 3,
          isDefault: false,
          isDemoVariant: true,
          orderNumber: rawOrder.number,
          payer: rawOrder.payer,
          stageLabel: 'Согласование аналога',
          eyebrow: 'Доп. сценарий · Аналог согласован',
          headline: 'Все 10 позиций подтверждены',
          lead: {
            before:
              'Вы подтвердили замену позиции № 10 на усиленный тройник Ostendorf SN8 (+6 480 ₽). Сумма пересчитана по полному составу; менеджер выпустит новый счёт.',
          },
          proposalState: 'ready',
          paymentStatus: 'not_issued',
          billStatusLabel: 'Счёт не выставлен',
          deliveryPhase: 'none',
          showPrices: true,
          isRequestedOnly: false,
          listHeading: 'Позиции заявки',
          shippingButtonLabel: 'Сроки отгрузки',
          pdfNote: null,
          billSubline:
            'После согласования замены формируется новый счёт на 10 позиций (138 266 ₽). Исходный PDF DEMO-853933 на 9 позиций доступен в архиве версий.',
          footnote: SHIPPING_FOOTNOTE,
          vatNote: VAT_NOTE,
          items: analogItems,
          displayItems: analogDisplayItems,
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
            ...buildCoreHistory(3),
            {
              id: 'ev-analog-offered',
              title: 'Предложен аналог по позиции № 10',
              detail:
                'Тройник Ostendorf KG DN160/110 45° (усиленный класс SN8), 6 480 ₽.',
            },
            ...(includeDecisionHistory
              ? [
                  {
                    id: 'ev-analog-approved',
                    title: 'Покупатель согласовал замену',
                    detail:
                      'Позиция № 10 включена в итоговый состав (10 из 10, 138 266 ₽).',
                  },
                ]
              : []),
          ],
        }
      : analogDecision === 'rejected'
        ? {
            id: 'analog_approval',
            kind: 'extra_demo',
            coreStageIndex: null,
            contextStageIndex: 3,
            isDefault: false,
            isDemoVariant: true,
            orderNumber: rawOrder.number,
            payer: rawOrder.payer,
            stageLabel: 'Согласование аналога',
            eyebrow: 'Доп. сценарий · Подбираем другой вариант',
            headline: 'Аналог отклонён — ищем замену',
            lead: {
              before:
                'Вы отклонили усиленный тройник Ostendorf SN8 по ',
              linkText: 'строке № 10',
              linkItemId: 10,
              after:
                '. Счёт DEMO-853933 на 9 позиций остаётся действительным.',
            },
            proposalState: 'approved',
            paymentStatus: rawOrder.paymentStatus,
            billStatusLabel: 'Счёт не оплачен',
            deliveryPhase: 'none',
            showPrices: true,
            isRequestedOnly: false,
            listHeading: 'Позиции заявки',
            shippingButtonLabel: 'Сроки отгрузки',
            pdfNote: 'Учебный счёт · Не для оплаты',
            billSubline: null,
            footnote: SHIPPING_FOOTNOTE,
            vatNote: VAT_NOTE,
            items: analogItems,
            displayItems: analogDisplayItems,
            summary: analogSummary,
            invoice: availableInvoice,
            revisions: [baseRevisionActive],
            history: [
              ...buildCoreHistory(3),
              {
                id: 'ev-analog-offered',
                title: 'Предложен аналог по позиции № 10',
                detail:
                  'Тройник Ostendorf KG DN160/110 45° (усиленный класс SN8), 6 480 ₽.',
              },
              ...(includeDecisionHistory
                ? [
                    {
                      id: 'ev-analog-rejected',
                      title: 'Покупатель отклонил замену',
                      detail:
                        'Позиция № 10 возвращена менеджеру на повторный подбор.',
                    },
                  ]
                : []),
            ],
          }
        : {
            id: 'analog_approval',
            kind: 'extra_demo',
            coreStageIndex: null,
            contextStageIndex: 3,
            isDefault: false,
            isDemoVariant: true,
            orderNumber: rawOrder.number,
            payer: rawOrder.payer,
            stageLabel: 'Согласование аналога',
            eyebrow: 'Доп. сценарий · Нужен ваш ответ по замене',
            headline: 'Подобрано 9 из 10 — предложен аналог',
            lead: {
              before:
                'В позиции № 10 класс жёсткости не указан; предложен усиленный аналог Ostendorf SN8 (+6 480 ₽). Сравните характеристики в ',
              linkText: 'строке № 10',
              linkItemId: 10,
              after:
                ' — позиция войдёт в итог только после вашего подтверждения.',
            },
            proposalState: 'pending_approval',
            paymentStatus: rawOrder.paymentStatus,
            billStatusLabel: 'Счёт не оплачен',
            deliveryPhase: 'none',
            showPrices: true,
            isRequestedOnly: false,
            listHeading: 'Позиции заявки',
            shippingButtonLabel: 'Сроки отгрузки',
            pdfNote: 'Учебный счёт · Не для оплаты',
            billSubline: null,
            footnote: SHIPPING_FOOTNOTE,
            vatNote: VAT_NOTE,
            items: analogItems,
            displayItems: analogDisplayItems,
            summary: analogSummary,
            invoice: availableInvoice,
            revisions: [
              {
                ...baseRevisionActive,
                changeNote: 'Действует до вашего решения по замене № 10',
              },
            ],
            history: [
              ...buildCoreHistory(3),
              {
                id: 'ev-analog-offered',
                title: 'Требуется согласование аналога (позиция № 10)',
                detail:
                  'Предложен усиленный тройник Ostendorf SN8 за 6 480 ₽.',
              },
            ],
          };

  return {
    // 0. Создана
    created: {
      id: 'created',
      kind: 'core',
      coreStageIndex: 0,
      contextStageIndex: 0,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Создана',
      eyebrow: '',
      headline: 'Мы приняли вашу заявку',
      lead: {
        before:
          'Менеджер начнёт подбор по всем 10 позициям. От вас пока ничего не требуется.',
      },
      proposalState: 'collecting',
      paymentStatus: 'not_issued',
      billStatusLabel: 'Счёт не выставлен',
      deliveryPhase: 'none',
      showPrices: false,
      isRequestedOnly: true,
      listHeading: 'Позиции заявки',
      shippingButtonLabel: null,
      pdfNote: null,
      billSubline: null,
      footnote: BASE_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: createdItems,
      displayItems: createdItems,
      summary: createdSummary,
      invoice: notIssuedInvoice,
      revisions: [],
      history: buildCoreHistory(0),
    },

    // 1. В работе
    working: {
      id: 'working',
      kind: 'core',
      coreStageIndex: 1,
      contextStageIndex: 1,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'В работе',
      eyebrow: 'Подбор начался',
      headline: 'Подбираем товары',
      lead: {
        before: returnedToWork
          ? 'Вы вернули предложение на доработку. Менеджер проверит условия и снова пришлёт их на согласование.'
          : 'Проверяем наличие, цены и сроки отгрузки. Когда появится предложение, вы сможете его согласовать.',
      },
      proposalState: 'collecting',
      paymentStatus: 'not_issued',
      billStatusLabel: 'Счёт не выставлен',
      deliveryPhase: 'none',
      showPrices: false,
      isRequestedOnly: false,
      listHeading: 'Позиции заявки',
      shippingButtonLabel: null,
      pdfNote: null,
      billSubline: null,
      footnote: BASE_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: workingItems,
      displayItems: workingItems,
      summary: workingSummary,
      invoice: notIssuedInvoice,
      revisions: [],
      history: buildCoreHistory(1, returnedToWork),
      returnedToWork,
    },

    // 2. На согласовании
    approval: {
      id: 'approval',
      kind: 'core',
      coreStageIndex: 2,
      contextStageIndex: 2,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'На согласовании',
      eyebrow: 'Нужно ваше решение',
      headline: 'Проверьте 9 позиций',
      lead: {
        before: 'Проверьте счёт и согласуйте предложение. Ещё подбираем ',
        linkText: 'тройник из строки № 10',
        linkItemId: 10,
        after: '. Его предложим отдельно.',
      },
      proposalState: 'pending_approval',
      paymentStatus: 'unpaid',
      billStatusLabel: 'Счёт на согласовании',
      deliveryPhase: 'none',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Позиции заявки',
      shippingButtonLabel: 'Сроки отгрузки',
      pdfNote: 'Учебный счёт · Не для оплаты',
      billSubline: null,
      footnote: SHIPPING_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: partialItems,
      displayItems: partialDisplayItems,
      summary: partialSummary,
      invoice: availableInvoice,
      revisions: [baseRevisionActive],
      history: buildCoreHistory(2),
    },

    // 3. Ждет оплаты (основной этап по умолчанию)
    payment: {
      id: 'payment',
      kind: 'core',
      coreStageIndex: 3,
      contextStageIndex: 3,
      isDefault: true,
      isDemoVariant: false,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Ждет оплаты',
      eyebrow: 'Подбор продолжается',
      headline: `Подобрано ${partialSummary.matchedCount} из ${partialSummary.totalCount} позиций`,
      lead: {
        before:
          'Вы можете оплатить 9 позиций сейчас или дождаться, пока мы подберём ',
        linkText: 'тройник из строки № 10',
        linkItemId: 10,
        after: '. Если оплатите сейчас, на тройник выставим отдельный счёт.',
      },
      proposalState: 'approved',
      paymentStatus: rawOrder.paymentStatus,
      billStatusLabel: 'Счёт не оплачен',
      deliveryPhase: 'none',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Позиции заявки',
      shippingButtonLabel: 'Сроки отгрузки',
      pdfNote: 'Учебный счёт · Не для оплаты',
      billSubline: null,
      footnote: SHIPPING_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: partialItems,
      displayItems: partialDisplayItems,
      summary: partialSummary,
      invoice: availableInvoice,
      revisions: [baseRevisionActive],
      history: buildCoreHistory(3),
    },

    // 4. Оплачено (только 9 оплаченных позиций счёта)
    paid: {
      id: 'paid',
      kind: 'core',
      coreStageIndex: 4,
      contextStageIndex: 4,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Оплачено',
      eyebrow: 'Комплектуем заказ',
      headline: 'Оплата получена',
      lead: {
        before: 'Готовим к отгрузке 9 оплаченных позиций.',
      },
      proposalState: 'approved',
      paymentStatus: 'paid',
      billStatusLabel: 'Счёт оплачен',
      deliveryPhase: 'preparing',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Оплаченные позиции',
      shippingButtonLabel: 'Сроки отгрузки',
      pdfNote: null,
      billSubline: PDF_SNAPSHOT_SUBLINE,
      footnote: SHIPPING_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: paidInvoiceItems,
      displayItems: paidInvoiceItems,
      summary: paidInvoiceSummary,
      invoice: {
        ...availableInvoice,
        secondaryNote: PDF_SNAPSHOT_SUBLINE,
      },
      revisions: [
        {
          ...baseRevisionActive,
          totalCount: paidInvoiceSummary.totalCount,
          status: 'paid',
          statusLabel: 'Оплачен',
          changeNote: 'Оплаченный счёт по 9 позициям',
        },
      ],
      history: buildCoreHistory(4),
    },

    // 5. Передано в доставку (только 9 позиций)
    delivery: {
      id: 'delivery',
      kind: 'core',
      coreStageIndex: 5,
      contextStageIndex: 5,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Передано в доставку',
      eyebrow: 'Доставка',
      headline: 'Заказ передан перевозчику',
      lead: {
        before: 'Все 9 позиций по счёту в пути.',
      },
      proposalState: 'approved',
      paymentStatus: 'paid',
      billStatusLabel: 'Счёт оплачен',
      deliveryPhase: 'in_transit',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Состав доставки',
      shippingButtonLabel: 'Поставка',
      pdfNote: null,
      billSubline: PDF_SNAPSHOT_SUBLINE,
      footnote: BASE_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: paidInvoiceItems,
      displayItems: paidInvoiceItems,
      summary: paidInvoiceSummary,
      invoice: {
        ...availableInvoice,
        secondaryNote: PDF_SNAPSHOT_SUBLINE,
      },
      revisions: [
        {
          ...baseRevisionActive,
          totalCount: paidInvoiceSummary.totalCount,
          status: 'paid',
          statusLabel: 'Оплачен',
          changeNote: 'Оплаченный счёт по 9 позициям',
        },
      ],
      history: buildCoreHistory(5),
    },

    // 6. Доставлено (только 9 позиций)
    delivered: {
      id: 'delivered',
      kind: 'core',
      coreStageIndex: 6,
      contextStageIndex: 6,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Доставлено',
      eyebrow: 'Заказ выполнен',
      headline: 'Заказ доставлен',
      lead: {
        before: `Вы получили все 9 позиций по счёту ${rawOrder.invoice.number}.`,
      },
      proposalState: 'approved',
      paymentStatus: 'paid',
      billStatusLabel: 'Счёт оплачен',
      deliveryPhase: 'delivered',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Полученные товары',
      shippingButtonLabel: 'Поставка',
      pdfNote: 'Архивный документ',
      billSubline: PDF_SNAPSHOT_SUBLINE,
      footnote: BASE_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: paidInvoiceItems,
      displayItems: paidInvoiceItems,
      summary: paidInvoiceSummary,
      invoice: {
        ...availableInvoice,
        secondaryNote: PDF_SNAPSHOT_SUBLINE,
      },
      revisions: [
        {
          ...baseRevisionActive,
          totalCount: paidInvoiceSummary.totalCount,
          status: 'paid',
          statusLabel: 'Оплачен',
          changeNote: 'Архивный счёт по 9 полученным позициям',
        },
      ],
      history: buildCoreHistory(6),
    },

    // Дополнительные B2B-демо (V1)
    analog_approval: analogScenario,

    item_unavailable: {
      id: 'item_unavailable',
      kind: 'extra_demo',
      coreStageIndex: null,
      contextStageIndex: 3,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Товар недоступен',
      eyebrow: 'Доп. сценарий · Подбор завершён',
      headline: 'Доступно 9 из 10 позиций',
      lead: {
        before: 'По ',
        linkText: 'тройнику из строки № 10',
        linkItemId: 10,
        after:
          ' нет остатков у поставщиков. Подбор закрыт — сумма 131 786 ₽ по 9 позициям окончательная.',
      },
      proposalState: 'ready',
      paymentStatus: rawOrder.paymentStatus,
      billStatusLabel: 'Счёт не оплачен',
      deliveryPhase: 'none',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Позиции заявки',
      shippingButtonLabel: 'Сроки отгрузки',
      pdfNote: 'Учебный счёт · Не для оплаты',
      billSubline:
        'В учебном PDF зафиксирована формулировка на момент выставления счёта (9 позиций на 131 786 ₽); закрытие 10-й позиции как недоступной на состав и сумму счёта не влияет.',
      footnote: SHIPPING_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: unavailableItems,
      displayItems: unavailableDisplayItems,
      summary: unavailableSummary,
      invoice: {
        ...availableInvoice,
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
        ...buildCoreHistory(3),
        {
          id: 'ev-unavailable',
          title: 'Позиция № 10 закрыта как недоступная',
          detail:
            'Нет в наличии у поставщиков. Итоговый состав зафиксирован на 9 позициях (131 786 ₽).',
        },
      ],
    },

    ready_demo: {
      id: 'ready_demo',
      kind: 'extra_demo',
      coreStageIndex: null,
      contextStageIndex: 3,
      isDefault: false,
      isDemoVariant: true,
      orderNumber: rawOrder.number,
      payer: rawOrder.payer,
      stageLabel: 'Предложение 10 из 10',
      eyebrow: 'Доп. сценарий · Все позиции подобраны',
      headline: 'Подобраны все 10 позиций',
      lead: {
        before:
          'Демо-сценарий с условной ценой для тройника № 10 (1 450 ₽ × 4 шт. = 5 800 ₽). Обновлённый счёт на 10 позиций ещё не выставлен.',
      },
      proposalState: 'ready',
      paymentStatus: 'not_issued',
      billStatusLabel: 'Счёт не выставлен',
      deliveryPhase: 'none',
      showPrices: true,
      isRequestedOnly: false,
      listHeading: 'Позиции заявки',
      shippingButtonLabel: 'Сроки отгрузки',
      pdfNote: null,
      billSubline:
        'Обновлённый счёт на 10 позиций ещё не выставлен. Учебный PDF DEMO-853933 оформлен только на 9 позиций (131 786 ₽) и доступен в архиве версий.',
      footnote: SHIPPING_FOOTNOTE,
      vatNote: VAT_NOTE,
      items: readyDemoItems,
      displayItems: readyDemoItems,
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
        ...buildCoreHistory(3),
        {
          id: 'ev-ready-demo',
          title: 'Подобрана позиция № 10 (демо)',
          detail:
            'Добавлена условная цена 5 800 ₽. Итог пересчитан на 137 586 ₽; ожидается выпуск нового счёта.',
        },
      ],
    },
  };
}
