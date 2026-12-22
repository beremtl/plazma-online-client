import type { OrderItem, OrderScenario } from '../../types/order';
import {
  formatCompactShippingEta,
  isAnalogApprovalItem,
  isMatchedItem,
  isUnavailableItem,
} from '../../utils/orderCalculations';

export type ItemFilter = 'all' | 'matched' | 'attention';

/**
 * Поиск по номеру строки (1 или 01), исходному названию и — только если на этапе
 * открыто предложение — по названию поставщика и артикулу.
 */
export function matchesItemQuery(
  item: OrderItem,
  rawQuery: string,
  showPrices: boolean,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return true;
  }

  const fields: Array<string | number> = [
    item.id,
    String(item.id).padStart(2, '0'),
    item.clientName,
  ];

  if (showPrices && (isMatchedItem(item) || isAnalogApprovalItem(item))) {
    fields.push(item.supplierName, item.supplierSku);
  }

  return fields.join(' ').toLowerCase().includes(q);
}

/**
 * Фильтрация по статусу строки.
 */
export function matchesItemFilter(
  item: OrderItem,
  filter: ItemFilter,
): boolean {
  if (filter === 'all') {
    return true;
  }
  if (filter === 'matched') {
    return isMatchedItem(item);
  }
  return !isMatchedItem(item);
}

/**
 * Короткая подпись срока отгрузки или статуса доставки для строки товара.
 */
export function getRowEtaLabel(
  item: OrderItem,
  scenario: OrderScenario,
): string | null {
  if (!scenario.showPrices || !isMatchedItem(item)) {
    return null;
  }
  if (scenario.deliveryPhase === 'in_transit') {
    return 'В пути';
  }
  if (scenario.deliveryPhase === 'delivered') {
    return 'Доставлено';
  }
  return formatCompactShippingEta(item.shippingEta);
}

/**
 * Подпись статуса в колонке стоимости для неоценённой строки.
 */
export function getUnpricedCostLabel(
  item: OrderItem,
  scenario: OrderScenario,
): string {
  if (scenario.id === 'working') {
    return 'В работе';
  }
  if (isUnavailableItem(item)) {
    return 'Исключена';
  }
  if (isAnalogApprovalItem(item)) {
    return 'Вне счёта';
  }
  return 'Вне счёта';
}

/**
 * Вторичная подпись под наименованием неоценённой строки.
 */
export function getUnpricedSubLabel(
  item: OrderItem,
  scenario: OrderScenario,
): string {
  if (!scenario.showPrices) {
    return '';
  }
  if (isAnalogApprovalItem(item)) {
    return 'На согласовании · предложен аналог';
  }
  if (isUnavailableItem(item)) {
    return 'Нет у поставщиков';
  }
  if (item.status === 'pending' && item.pendingMode === 'analog_rejected') {
    return 'Подбираем другой вариант';
  }
  return 'На подборе';
}

/**
 * Подпись статуса для печатной таблицы A4.
 */
export function getPrintStatusLabel(
  item: OrderItem,
  scenario: OrderScenario,
): string {
  if (scenario.deliveryPhase === 'in_transit') {
    return 'В пути';
  }
  if (scenario.deliveryPhase === 'delivered') {
    return 'Доставлено';
  }
  if (isMatchedItem(item)) {
    return scenario.deliveryPhase === 'preparing' ? 'Оплачена' : 'Подобрана';
  }
  if (isAnalogApprovalItem(item)) {
    return 'На согласовании';
  }
  if (isUnavailableItem(item)) {
    return 'Нет у поставщиков';
  }
  if (scenario.id === 'working') {
    return 'В работе';
  }
  if (scenario.id === 'created') {
    return 'В заявке';
  }
  return 'На подборе';
}
