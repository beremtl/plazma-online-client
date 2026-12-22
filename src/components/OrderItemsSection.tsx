import { useEffect, useMemo, useRef, useState } from 'react';
import type { ItemComment, OrderScenario } from '../types/order';
import { exportScenarioToExcel } from '../utils/exportExcel';
import { Icon } from './items/Icons';
import { OrderItemRow } from './items/OrderItemRow';
import { PrintItemsTable } from './items/PrintItemsTable';
import {
  matchesItemFilter,
  matchesItemQuery,
  type ItemFilter,
} from './items/itemHelpers';
import styles from './OrderItemsSection.module.css';

interface OrderItemsSectionProps {
  scenario: OrderScenario;
  searchOpen: boolean;
  searchQuery: string;
  statusFilter: ItemFilter;
  itemComments: Record<number, ItemComment[]>;
  onToggleSearch: (open: boolean) => void;
  onSearchQueryChange: (query: string) => void;
  onStatusFilterChange: (filter: ItemFilter) => void;
  onOpenShipping: () => void;
  onOpenItem: (itemId: number) => void;
}

export function OrderItemsSection({
  scenario,
  searchOpen,
  searchQuery,
  statusFilter,
  itemComments,
  onToggleSearch,
  onSearchQueryChange,
  onStatusFilterChange,
  onOpenShipping,
  onOpenItem,
}: OrderItemsSectionProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBtnRef = useRef<HTMLButtonElement>(null);
  const [exportingExcel, setExportingExcel] = useState(false);

  const attentionCount =
    scenario.summary.pendingCount +
    scenario.summary.needsApprovalCount +
    scenario.summary.unavailableCount;

  const hasMixedStatuses =
    scenario.showPrices &&
    scenario.summary.matchedCount > 0 &&
    attentionCount > 0;

  const effectiveFilter: ItemFilter = hasMixedStatuses ? statusFilter : 'all';

  // Автоматический сброс фильтра, когда в сценарии не осталось смешанных статусов
  // (например, после согласования единственного аналога под фильтром «На согласовании»)
  useEffect(() => {
    if (!hasMixedStatuses && statusFilter !== 'all') {
      onStatusFilterChange('all');
    }
  }, [hasMixedStatuses, statusFilter, onStatusFilterChange]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const filteredItems = useMemo(
    () =>
      scenario.displayItems.filter(
        (item) =>
          matchesItemFilter(item, effectiveFilter) &&
          matchesItemQuery(item, searchQuery, scenario.showPrices),
      ),
    [scenario.displayItems, scenario.showPrices, effectiveFilter, searchQuery],
  );

  const attentionFilterLabel =
    scenario.summary.needsApprovalCount > 0
      ? `На согласовании (${scenario.summary.needsApprovalCount})`
      : scenario.summary.unavailableCount > 0
        ? `Недоступны (${scenario.summary.unavailableCount})`
        : `На подборе (${scenario.summary.pendingCount})`;

  const handleCloseSearch = () => {
    onToggleSearch(false);
    searchBtnRef.current?.focus();
  };

  const handleResetSearch = () => {
    onSearchQueryChange('');
    onStatusFilterChange('all');
    searchInputRef.current?.focus();
  };

  const handleExportExcel = async () => {
    if (exportingExcel) {
      return;
    }
    setExportingExcel(true);
    try {
      await exportScenarioToExcel(scenario);
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <section aria-labelledby="items-heading" className={styles.section}>
      <div className={styles.listHead}>
        <h2 id="items-heading" className={styles.heading}>
          {scenario.listHeading}
        </h2>

        <div className={`${styles.labels} no-print`}>
          <button
            ref={searchBtnRef}
            type="button"
            className={styles.iconBtn}
            aria-label="Поиск товаров"
            aria-expanded={searchOpen}
            aria-controls="search"
            onClick={() => {
              if (searchOpen) {
                handleCloseSearch();
              } else {
                onToggleSearch(true);
              }
            }}
          >
            <Icon name="search" className={styles.iconSvg} />
          </button>

          {scenario.shippingButtonLabel && (
            <button
              type="button"
              className={styles.shipBtn}
              aria-haspopup="dialog"
              onClick={onOpenShipping}
            >
              <Icon name="truck" className={styles.shipIcon} />
              <span>{scenario.shippingButtonLabel}</span>
            </button>
          )}
        </div>
      </div>

      <div id="search" className={`${styles.toolsWrap} no-print`} hidden={!searchOpen}>
        <div className={styles.tools}>
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Поиск по названию или артикулу"
            placeholder="Название или артикул"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
          />
          <button
            type="button"
            className={styles.closeSearchBtn}
            onClick={handleCloseSearch}
          >
            Закрыть
          </button>
        </div>

        {hasMixedStatuses && (
          <div
            className={styles.filterBar}
            role="group"
            aria-label="Фильтр по статусу позиций"
          >
            <button
              type="button"
              className={`${styles.filterPill} ${effectiveFilter === 'all' ? styles.filterActive : ''}`}
              aria-pressed={effectiveFilter === 'all'}
              onClick={() => onStatusFilterChange('all')}
            >
              Все ({scenario.displayItems.length})
            </button>
            <button
              type="button"
              className={`${styles.filterPill} ${effectiveFilter === 'matched' ? styles.filterActive : ''}`}
              aria-pressed={effectiveFilter === 'matched'}
              onClick={() => onStatusFilterChange('matched')}
            >
              Подобраны ({scenario.summary.matchedCount})
            </button>
            <button
              type="button"
              className={`${styles.filterPill} ${effectiveFilter === 'attention' ? styles.filterActive : ''}`}
              aria-pressed={effectiveFilter === 'attention'}
              onClick={() => onStatusFilterChange('attention')}
            >
              {attentionFilterLabel}
            </button>
          </div>
        )}
      </div>

      <div id="items" className={`${styles.list} ${styles.screenOnly}`}>
        {filteredItems.length > 0 ? (
          filteredItems.map((item) => (
            <OrderItemRow
              key={item.id}
              item={item}
              scenario={scenario}
              commentCount={itemComments[item.id]?.length ?? 0}
              onOpenItem={onOpenItem}
            />
          ))
        ) : (
          <div className={styles.noresults}>
            Таких позиций нет.{' '}
            <button
              type="button"
              className={styles.resetLink}
              onClick={handleResetSearch}
            >
              Сбросить поиск
            </button>
          </div>
        )}
      </div>

      <PrintItemsTable scenario={scenario} />

      <div className={styles.footRow}>
        <p id="foot" className={styles.end}>
          {scenario.footnote}
        </p>

        <div className={`${styles.utilityActions} no-print`}>
          <button
            type="button"
            className={styles.utilityBtn}
            disabled={exportingExcel}
            onClick={handleExportExcel}
          >
            <Icon name="file" className={styles.utilityIcon} />
            <span>{exportingExcel ? 'Готовим Excel…' : 'Скачать Excel'}</span>
          </button>
          <button
            type="button"
            className={styles.utilityBtn}
            onClick={() => window.print()}
          >
            <Icon name="printer" className={styles.utilityIcon} />
            <span>Печать</span>
          </button>
        </div>
      </div>
    </section>
  );
}
