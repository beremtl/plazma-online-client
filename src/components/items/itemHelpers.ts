import type { OrderItem, PendingOrderItem } from '../../types/order';

export function getPendingCopy(item: PendingOrderItem): {
  badge: string;
  detail: string;
  etaLabel: string;
} {
  if (item.pendingMode === 'queued') {
    return {
      badge: 'Принята в заявку',
      detail: 'Позиция зарегистрирована — подбор поставщика ещё не начат',
      etaLabel: 'После подбора',
    };
  }

  if (item.pendingMode === 'searching') {
    return {
      badge: 'Идёт подбор',
      detail: 'Проверяем наличие, аналоги и актуальную цену у поставщиков',
      etaLabel: 'Уточняется',
    };
  }

  if (item.pendingMode === 'analog_rejected') {
    return {
      badge: 'Подбираем другой вариант',
      detail:
        'Усиленный аналог Ostendorf SN8 отклонён покупателем — менеджер ищет другой вариант',
      etaLabel: 'После подбора',
    };
  }

  return {
    badge: 'Ожидает подбора',
    detail: 'Подбираем предложение поставщика — позиция пока не включена в счёт',
    etaLabel: 'После подбора',
  };
}

export function matchesSearchQuery(
  item: OrderItem,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) {
    return true;
  }

  const fields = [
    String(item.id),
    item.clientName,
    item.supplierName ?? '',
    item.supplierSku ?? '',
  ];

  return fields.some((field) => field.toLowerCase().includes(normalizedQuery));
}
