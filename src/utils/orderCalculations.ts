import type {
  AnalogApprovalItem,
  MatchedOrderItem,
  OrderItem,
  OrderSummary,
  PendingOrderItem,
  RawOrderData,
  ShippingEtaGroup,
  UnavailableOrderItem,
} from '../types/order';
import { formatShippingEta } from './format';

export function isMatchedItem(item: OrderItem): item is MatchedOrderItem {
  return item.status === 'matched';
}

export function isPendingItem(item: OrderItem): item is PendingOrderItem {
  return item.status === 'pending';
}

export function isAnalogApprovalItem(
  item: OrderItem,
): item is AnalogApprovalItem {
  return item.status === 'needs_approval';
}

export function isUnavailableItem(
  item: OrderItem,
): item is UnavailableOrderItem {
  return item.status === 'unavailable';
}

/**
 * Считает сумму строки в целых копейках без погрешностей float.
 */
export function calculateLineTotalKopecks(
  item: Pick<MatchedOrderItem, 'unitPriceKopecks' | 'quantity'>,
): number {
  return item.unitPriceKopecks * item.quantity;
}

/**
 * Определяет, относится ли срок отгрузки к более длительной группе (например, 5–7 рабочих дней).
 */
export function isExtendedShippingEta(eta: string): boolean {
  const match = eta.match(/(\d+)/);
  if (!match?.[1]) {
    return false;
  }
  return Number.parseInt(match[1], 10) >= 5;
}

/**
 * Сокращённая подпись срока отгрузки для компактного вывода в строке товара.
 */
export function formatCompactShippingEta(eta: string): string {
  const formatted = formatShippingEta(eta);
  return formatted
    .replace(/\s+после оплаты$/i, '')
    .replace(/рабочих дня/i, 'раб. дня')
    .replace(/рабочих дней/i, 'раб. дней');
}

/**
 * Пересчитывает счётчики позиций, процент прогресса, общую сумму в копейках
 * и сгруппированные партии отгрузки непосредственно из массива товарных строк.
 * В сумму входят только подтверждённые позиции со статусом `matched`.
 */
export function calculateOrderSummary(items: readonly OrderItem[]): OrderSummary {
  let matchedCount = 0;
  let needsApprovalCount = 0;
  let unavailableCount = 0;
  let totalKopecks = 0;
  const pendingItems: PendingOrderItem[] = [];
  const attentionItemIds: number[] = [];
  const etaGroupsMap = new Map<
    string,
    { itemIds: number[]; totalKopecks: number }
  >();

  for (const item of items) {
    if (isMatchedItem(item)) {
      const lineTotal = calculateLineTotalKopecks(item);
      matchedCount += 1;
      totalKopecks += lineTotal;
      const existing = etaGroupsMap.get(item.shippingEta);
      if (existing) {
        existing.itemIds.push(item.id);
        existing.totalKopecks += lineTotal;
      } else {
        etaGroupsMap.set(item.shippingEta, {
          itemIds: [item.id],
          totalKopecks: lineTotal,
        });
      }
    } else if (isAnalogApprovalItem(item)) {
      needsApprovalCount += 1;
      attentionItemIds.push(item.id);
    } else if (isUnavailableItem(item)) {
      unavailableCount += 1;
      attentionItemIds.push(item.id);
    } else {
      pendingItems.push(item);
      attentionItemIds.push(item.id);
    }
  }

  const totalCount = items.length;
  const resolvedCount = matchedCount + unavailableCount;
  const matchedPercent =
    totalCount > 0 ? Math.round((matchedCount / totalCount) * 100) : 0;
  const resolvedPercent =
    totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;

  const shippingEtaGroups: ShippingEtaGroup[] = Array.from(
    etaGroupsMap.entries(),
  ).map(([eta, group]) => ({
    eta,
    shortEta: formatCompactShippingEta(eta),
    itemCount: group.itemIds.length,
    itemIds: group.itemIds,
    totalKopecks: group.totalKopecks,
    isExtended: isExtendedShippingEta(eta),
  }));

  return {
    matchedCount,
    pendingCount: pendingItems.length,
    needsApprovalCount,
    unavailableCount,
    totalCount,
    resolvedPercent,
    matchedPercent,
    totalKopecks,
    shippingEtaGroups,
    pendingItems,
    attentionItemIds,
  };
}

export interface OrderIntegrityReport {
  isValid: boolean;
  calculatedTotalKopecks: number;
  lineMismatches: number[];
  totalMatchesHeader: boolean;
  countsMatchHeader: boolean;
}

/**
 * Проверяет целостность исходного JSON-файла заявки:
 * совпадение построчных произведений, общей суммы и счётчиков.
 */
export function validateRawOrderData(order: RawOrderData): OrderIntegrityReport {
  const lineMismatches: number[] = [];

  for (const item of order.items) {
    if (isMatchedItem(item)) {
      const expected = calculateLineTotalKopecks(item);
      if (expected !== item.lineTotalKopecks) {
        lineMismatches.push(item.id);
      }
    }
  }

  const summary = calculateOrderSummary(order.items);
  const totalMatchesHeader = summary.totalKopecks === order.totalKopecks;
  const countsMatchHeader =
    summary.matchedCount === order.processedCount &&
    summary.totalCount === order.totalCount;

  return {
    isValid: lineMismatches.length === 0 && totalMatchesHeader && countsMatchHeader,
    calculatedTotalKopecks: summary.totalKopecks,
    lineMismatches,
    totalMatchesHeader,
    countsMatchHeader,
  };
}
