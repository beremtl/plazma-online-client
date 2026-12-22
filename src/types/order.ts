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
 * Этап обработки входящей заявки глазами покупателя.
 * Не зависит от статуса оплаты выставленного счёта.
 */
export type ProcessingStage =
  | 'received'
  | 'matching'
  | 'partially_matched'
  | 'ready';

/**
 * Независимый статус оплаты конкретного счёта.
 */
export type PaymentStatus = 'not_issued' | 'unpaid' | 'paid';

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
  itemCount: number;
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
  timestamp: string;
  title: string;
  detail: string;
  actor: string;
  tone: 'neutral' | 'info' | 'success' | 'warning';
}

export type ScenarioId =
  | 'received'
  | 'matching'
  | 'partial_unpaid'
  | 'partial_paid'
  | 'analog_approval'
  | 'item_unavailable'
  | 'ready_demo';

export type ScenarioGroup = 'core' | 'b2b_extended';

export interface StageDefinition {
  id: ProcessingStage;
  stepNumber: number;
  label: string;
  shortLabel: string;
  description: string;
}

export interface OrderScenario {
  id: ScenarioId;
  group: ScenarioGroup;
  shortLabel: string;
  switcherHint: string;
  isDefault: boolean;
  isDemoVariant: boolean;
  orderNumber: string;
  payer: PayerInfo;
  stage: ProcessingStage;
  paymentStatus: PaymentStatus;
  actionRequired: boolean;
  actionBadgeLabel: string;
  headline: string;
  statusDetail: string;
  nextStepText: string;
  buyerGuidance: string;
  vatNote: string;
  offerValidityNote: string | null;
  items: OrderItem[];
  summary: OrderSummary;
  invoice: InvoiceViewModel;
  revisions: OfferRevision[];
  history: HistoryEvent[];
  /** Идентификатор позиции для быстрого перехода из сводки и карточки счёта. */
  focusItemId: number | null;
  focusItemLabel: string | null;
}
