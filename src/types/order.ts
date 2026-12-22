export interface PayerInfo {
  name: string;
  /** Строка, чтобы не потерять ведущие нули (например, 0000000000). */
  inn: string;
  /** Строка, чтобы не потерять ведущие нули (например, 000000000). */
  kpp: string;
  address: string;
  email: string;
  isFictional: boolean;
  note: string;
}

export interface RawInvoiceInfo {
  number: string;
  filename: string;
  url: string;
  isTraining: boolean;
  note: string;
}

export interface AnalogSpecDiff {
  label: string;
  requested: string;
  offered: string;
}

export interface MatchedOrderItem {
  id: number;
  clientName: string;
  supplierName: string;
  supplierSku: string;
  quantity: number;
  unit: string;
  unitPriceKopecks: number;
  lineTotalKopecks: number;
  shippingEta: string;
  status: 'matched';
  /** Отметка вымышленного подбора в дополнительных демо-сценариях. */
  isDemoMock?: boolean;
  /** Отметка подтверждённого покупателем аналога. */
  approvedAnalogNote?: string;
}

export interface PendingOrderItem {
  id: number;
  clientName: string;
  supplierName: null;
  supplierSku: null;
  quantity: number;
  unit: string;
  unitPriceKopecks: null;
  lineTotalKopecks: null;
  shippingEta: null;
  status: 'pending';
  /** Уточнение состояния ожидания для ранних этапов и отклонённого аналога. */
  pendingMode?: 'queued' | 'searching' | 'awaiting_match' | 'analog_rejected';
}

export interface AnalogApprovalItem {
  id: number;
  clientName: string;
  supplierName: string;
  supplierSku: string;
  quantity: number;
  unit: string;
  unitPriceKopecks: number;
  lineTotalKopecks: number;
  shippingEta: string;
  status: 'needs_approval';
  analogDiffs: AnalogSpecDiff[];
  isDemoMock: true;
}

export interface UnavailableOrderItem {
  id: number;
  clientName: string;
  supplierName: null;
  supplierSku: null;
  quantity: number;
  unit: string;
  unitPriceKopecks: null;
  lineTotalKopecks: null;
  shippingEta: null;
  status: 'unavailable';
  unavailableReason: string;
  isDemoMock: true;
}

export type OrderItem =
  | MatchedOrderItem
  | PendingOrderItem
  | AnalogApprovalItem
  | UnavailableOrderItem;

export type RawOrderItem = MatchedOrderItem | PendingOrderItem;

export interface RawOrderData {
  number: string;
  paymentStatus: 'unpaid' | 'paid';
  processedCount: number;
  totalCount: number;
  currency: 'RUB';
  totalKopecks: number;
  payer: PayerInfo;
  invoice: RawInvoiceInfo;
  items: RawOrderItem[];
  processingNote: string;
}

/**
 * Семь основных этапов жизненного цикла заявки глазами покупателя (V2).
 */
export type CoreStageId =
  | 'created'
  | 'working'
  | 'approval'
  | 'payment'
  | 'paid'
  | 'delivery'
  | 'delivered';

/**
 * Дополнительные демонстрационные B2B-сценарии (сохранены из V1).
 */
export type ExtraDemoId =
  | 'analog_approval'
  | 'item_unavailable'
  | 'ready_demo';

export type ScenarioId = CoreStageId | ExtraDemoId;

export type LegacyScenarioAlias =
  | 'received'
  | 'matching'
  | 'partial_unpaid'
  | 'partial_paid';

export type ScenarioKind = 'core' | 'extra_demo';

/**
 * Состояние предложения отдельно от статуса оплаты и исполнения поставки.
 */
export type ProposalState =
  | 'collecting'
  | 'pending_approval'
  | 'approved'
  | 'ready';

/**
 * Независимый статус оплаты конкретного счёта.
 */
export type PaymentStatus = 'not_issued' | 'unpaid' | 'paid';

/**
 * Этап исполнения оплаченной поставки.
 */
export type DeliveryPhase = 'none' | 'preparing' | 'in_transit' | 'delivered';

export type InvoiceAvailability = 'not_issued' | 'available' | 'pending_reissue';

export interface InvoiceViewModel {
  availability: InvoiceAvailability;
  number: string | null;
  filename: string | null;
  url: string | null;
  includedItemCount: number;
  isTraining: boolean;
  note: string;
  secondaryNote?: string;
}

export interface ShippingEtaGroup {
  eta: string;
  shortEta: string;
  itemCount: number;
  itemIds: number[];
  totalKopecks: number;
  isExtended: boolean;
}

export interface OrderSummary {
  matchedCount: number;
  pendingCount: number;
  needsApprovalCount: number;
  unavailableCount: number;
  totalCount: number;
  /** Процент обработанных позиций (подобранных или закрытых как недоступные). */
  resolvedPercent: number;
  /** Процент подобранных позиций. */
  matchedPercent: number;
  totalKopecks: number;
  shippingEtaGroups: ShippingEtaGroup[];
  pendingItems: PendingOrderItem[];
  /** Позиции, требующие внимания (в подборе, на согласовании или недоступны). */
  attentionItemIds: number[];
}

export type AnalogDecision = 'pending' | 'approved' | 'rejected';

export type OfferRevisionStatus = 'active' | 'superseded' | 'paid';

export interface OfferRevision {
  version: number;
  invoiceNumber: string | null;
  matchedCount: number;
  totalCount: number;
  totalKopecks: number;
  status: OfferRevisionStatus;
  statusLabel: string;
  changeNote: string;
  deltaKopecks?: number;
  pdfUrl?: string | null;
  pdfFilename?: string | null;
}

export interface ItemComment {
  id: string;
  itemId: number;
  text: string;
  createdAt: number;
  /** Устаревшее поле для обратной совместимости; дата вычисляется из createdAt. */
  timestamp?: string;
}

export interface HistoryEvent {
  id: string;
  timestamp?: string;
  title: string;
  detail: string;
  actor?: string;
  tone?: 'neutral' | 'info' | 'success' | 'warning';
}

export interface CoreStageDefinition {
  id: CoreStageId;
  index: number;
  label: string;
}

export interface LeadContent {
  before: string;
  linkText?: string;
  linkItemId?: number;
  after?: string;
}

export interface OrderScenario {
  id: ScenarioId;
  kind: ScenarioKind;
  /** Индекс этапа 0..6 для основных этапов или null для дополнительных демо. */
  coreStageIndex: number | null;
  /** Ближайший этап в шкале (для визуальной ориентации в доп. сценариях). */
  contextStageIndex: number;
  isDefault: boolean;
  isDemoVariant: boolean;
  orderNumber: string;
  payer: PayerInfo;
  stageLabel: string;
  eyebrow: string;
  headline: string;
  lead: LeadContent;
  proposalState: ProposalState;
  paymentStatus: PaymentStatus;
  billStatusLabel: string;
  deliveryPhase: DeliveryPhase;
  /** Показывать ли цены, артикулы поставщика и блок счёта. */
  showPrices: boolean;
  /** Этап «Создана»: строки без статуса и без блока предложения в карточке. */
  isRequestedOnly: boolean;
  listHeading: string;
  shippingButtonLabel: string | null;
  pdfNote: string | null;
  billSubline: string | null;
  footnote: string;
  vatNote: string;
  /** Позиции этапа в исходной нумерации (10 на этапах 0–3 и доп. демо, 9 на этапах 4–6). */
  items: OrderItem[];
  /** Позиции в порядке вывода на экране (№ 10 первой на этапах 2–3 и в части доп. демо). */
  displayItems: OrderItem[];
  summary: OrderSummary;
  invoice: InvoiceViewModel;
  revisions: OfferRevision[];
  history: HistoryEvent[];
  /** Признак перехода на «В работе» кнопкой «Вернуть в работу». */
  returnedToWork?: boolean;
}
