import { useEffect, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Search, X } from 'lucide-react';
import type { AnalogDecision, ItemComment, OrderScenario } from '../types/order';
import { isMatchedItem } from '../utils/orderCalculations';
import {
  formatPositionCountGenitive,
  formatRublesFromKopecks,
} from '../utils/format';
import { exportScenarioToExcel } from '../utils/exportExcel';
import { matchesSearchQuery } from './items/itemHelpers';
import { OrderItemTableRow } from './items/OrderItemTableRow';
import { OrderItemMobileCard } from './items/OrderItemMobileCard';
import styles from './OrderItemsSection.module.css';

export interface JumpRequest {
  itemId: number;
  nonce: number;
}

interface OrderItemsSectionProps {
  scenario: OrderScenario;
  jumpRequest: JumpRequest | null;
  itemComments: Record<number, ItemComment[]>;
  onAnalogDecision: (decision: AnalogDecision) => void;
  onAddComment: (itemId: number, text: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
}

type ItemFilter = 'all' | 'matched' | 'attention';

export function OrderItemsSection({
  scenario,
  jumpRequest,
  itemComments,
  onAnalogDecision,
  onAddComment,
  onDeleteComment,
}: OrderItemsSectionProps) {
  const [filter, setFilter] = useState<ItemFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const { items, summary } = scenario;

  const attentionCount =
    summary.pendingCount + summary.needsApprovalCount + summary.unavailableCount;
  const hasMixedStatuses = summary.matchedCount > 0 && attentionCount > 0;
  // Автоматически не удерживаем скрытый фильтр (например, после согласования аналога 10/10)
  const effectiveFilter: ItemFilter = hasMixedStatuses ? filter : 'all';

  const attentionFilterLabel =
    summary.needsApprovalCount > 0
      ? 'На согласовании'
      : summary.unavailableCount > 0 && summary.pendingCount === 0
        ? 'Нет в наличии'
        : 'Ожидают подбора';

  useEffect(() => {
    setFilter('all');
    setSearchQuery('');
    setExportError(null);
  }, [scenario.id]);

  useEffect(() => {
    if (!hasMixedStatuses && filter !== 'all') {
      setFilter('all');
    }
  }, [hasMixedStatuses, filter]);

  useEffect(() => {
    if (!jumpRequest) {
      return;
    }

    setFilter('all');
    setSearchQuery('');

    const scrollTimer = window.setTimeout(() => {
      const container = sectionRef.current;
      if (!container) {
        return;
      }

      const candidates = container.querySelectorAll<HTMLElement>(
        `[data-item-id="${jumpRequest.itemId}"]`,
      );
      const visibleTarget = Array.from(candidates).find(
        (el) => el.offsetParent !== null,
      );

      visibleTarget?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedItemId(jumpRequest.itemId);
    }, 40);

    const clearTimer = window.setTimeout(() => {
      setHighlightedItemId(null);
    }, 2400);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [jumpRequest]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (effectiveFilter === 'matched' && !isMatchedItem(item)) {
        return false;
      }
      if (effectiveFilter === 'attention' && isMatchedItem(item)) {
        return false;
      }
      return matchesSearchQuery(item, normalizedQuery);
    });
  }, [items, effectiveFilter, normalizedQuery]);

  const visibleItemIds = useMemo(
    () => new Set(visibleItems.map((item) => item.id)),
    [visibleItems],
  );

  const isFilteredOnScreen = visibleItems.length !== items.length;

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    setExportError(null);
    try {
      await exportScenarioToExcel(scenario);
    } catch {
      setExportError('Не удалось сформировать файл Excel. Попробуйте ещё раз.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const hasMatchedItems = summary.matchedCount > 0;
  const hasUnresolvedItems =
    summary.pendingCount > 0 || summary.needsApprovalCount > 0;

  return (
    <section
      ref={sectionRef}
      className={styles.section}
      aria-labelledby="items-section-heading"
    >
      <div className={styles.sectionHeader}>
        <div className={styles.titleRow}>
          <div className={styles.titleBlock}>
            <h2 id="items-section-heading" className={styles.sectionTitle}>
              Товарные позиции заявки
            </h2>
            <p className={styles.sectionSubtitle}>
              Исходные строки заявки и подобранные товары поставщиков
            </p>
          </div>

          <button
            type="button"
            className={`${styles.excelButton} no-print`}
            disabled={isExportingExcel}
            onClick={handleExportExcel}
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>{isExportingExcel ? 'Формируем…' : 'Скачать Excel (.xlsx)'}</span>
          </button>
        </div>

        <div className={`${styles.toolbar} no-print`}>
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Поиск по названию или артикулу…"
              aria-label="Поиск по названию товара или артикулу"
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => setSearchQuery('')}
                aria-label="Очистить поиск"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          {hasMixedStatuses && (
            <div
              className={styles.filterGroup}
              role="group"
              aria-label="Фильтр товарных позиций"
            >
              <button
                type="button"
                aria-pressed={effectiveFilter === 'all'}
                className={`${styles.filterBtn} ${
                  effectiveFilter === 'all' ? styles.filterBtnActive : ''
                }`}
                onClick={() => setFilter('all')}
              >
                Все <span className="tabular-nums">({summary.totalCount})</span>
              </button>
              <button
                type="button"
                aria-pressed={effectiveFilter === 'matched'}
                className={`${styles.filterBtn} ${
                  effectiveFilter === 'matched' ? styles.filterBtnActive : ''
                }`}
                onClick={() => setFilter('matched')}
              >
                Подобраны <span className="tabular-nums">({summary.matchedCount})</span>
              </button>
              <button
                type="button"
                aria-pressed={effectiveFilter === 'attention'}
                className={`${styles.filterBtn} ${
                  effectiveFilter === 'attention' ? styles.filterBtnActive : ''
                }`}
                onClick={() => setFilter('attention')}
              >
                {attentionFilterLabel}{' '}
                <span className="tabular-nums">({attentionCount})</span>
              </button>
            </div>
          )}
        </div>

        {isFilteredOnScreen && visibleItems.length > 0 && (
          <p className={`${styles.filterNotice} no-print`}>
            Показано {visibleItems.length} из {items.length} позиций · итог ниже и
            печатная версия отражают всю заявку целиком.
          </p>
        )}

        {exportError && (
          <p className={styles.exportError} role="alert">
            {exportError}
          </p>
        )}
      </div>

      {visibleItems.length === 0 && (
        <div className={`${styles.emptyState} no-print`}>
          <p className={styles.emptyTitle}>
            {normalizedQuery
              ? `По запросу «${searchQuery.trim()}» ничего не найдено`
              : 'По выбранному фильтру позиций нет'}
          </p>
          <button
            type="button"
            className={styles.resetFilterBtn}
            onClick={() => {
              setSearchQuery('');
              setFilter('all');
            }}
          >
            Показать все позиции
          </button>
        </div>
      )}

      {/* Desktop table (также используется как полная компактная таблица в @media print) */}
      <div
        className={`${styles.desktopTableWrap} ${
          visibleItems.length === 0 ? styles.printOnlyWrap : ''
        }`}
      >
        <table className={styles.table}>
          <caption className="sr-only">
            Список товарных позиций заявки № {scenario.orderNumber}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.colIndex}>
                №
              </th>
              <th scope="col" className={styles.colName}>
                Вы запросили / Предлагаем
              </th>
              <th scope="col" className={styles.colQty}>
                Кол-во
              </th>
              <th scope="col" className={styles.colPrice}>
                Цена
              </th>
              <th scope="col" className={styles.colTotal}>
                Сумма
              </th>
              <th scope="col" className={styles.colShipping}>
                Срок отгрузки
              </th>
            </tr>
          </thead>

          <tbody>
            {items.map((item) => (
              <OrderItemTableRow
                key={`${scenario.id}-${item.id}`}
                item={item}
                isHighlighted={highlightedItemId === item.id}
                hiddenOnScreen={!visibleItemIds.has(item.id)}
                comments={itemComments[item.id] ?? []}
                onAnalogDecision={onAnalogDecision}
                onAddComment={onAddComment}
                onDeleteComment={onDeleteComment}
              />
            ))}
          </tbody>

          <tfoot>
            <tr className={styles.footerRow}>
              <td colSpan={4} className={styles.footerLabelCell}>
                {hasMatchedItems ? (
                  <div className={styles.footerSummaryText}>
                    <strong>
                      {hasUnresolvedItems
                        ? `Итого по заявке (${summary.matchedCount} подобранных позиций)`
                        : summary.unavailableCount > 0
                          ? `Итого по ${summary.matchedCount} доступным позициям`
                          : `Итого по всем ${summary.totalCount} позициям`}
                    </strong>
                    {hasUnresolvedItems && (
                      <span className={styles.footerCaveat}>
                        {summary.needsApprovalCount > 0
                          ? 'Без учёта 1 позиции на согласовании — итог обновится после решения'
                          : `Без учёта ${formatPositionCountGenitive(summary.pendingCount)} в подборе — итог может измениться`}
                      </span>
                    )}
                    {!hasUnresolvedItems && summary.unavailableCount > 0 && (
                      <span className={styles.footerNeutralNote}>
                        1 позиция недоступна у поставщиков — сумма окончательная
                      </span>
                    )}
                  </div>
                ) : (
                  <div className={styles.footerSummaryText}>
                    <strong>Стоимость пока неизвестна</strong>
                    <span className={styles.footerCaveat}>
                      Суммы появятся по мере подбора предложений поставщиков
                    </span>
                  </div>
                )}
              </td>
              <td className={`${styles.footerAmountCell} tabular-nums`}>
                {hasMatchedItems ? formatRublesFromKopecks(summary.totalKopecks) : '—'}
              </td>
              <td className={styles.footerSpacerCell} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile card list view (скрывается при печати в пользу компактной таблицы) */}
      {visibleItems.length > 0 && (
        <>
          <ul className={styles.mobileList} aria-label="Товарные позиции заявки">
            {visibleItems.map((item) => (
              <OrderItemMobileCard
                key={`${scenario.id}-${item.id}`}
                item={item}
                isHighlighted={highlightedItemId === item.id}
                comments={itemComments[item.id] ?? []}
                onAnalogDecision={onAnalogDecision}
                onAddComment={onAddComment}
                onDeleteComment={onDeleteComment}
              />
            ))}
          </ul>

          <div className={styles.mobileSummaryCard}>
            {hasMatchedItems ? (
              <>
                <div className={styles.mobileSummaryTop}>
                  <span className={styles.mobileSummaryLabel}>
                    {hasUnresolvedItems
                      ? `Итого по заявке (${summary.matchedCount} из ${summary.totalCount})`
                      : summary.unavailableCount > 0
                        ? `Итого по ${summary.matchedCount} доступным позициям`
                        : `Итого по ${summary.totalCount} позициям`}
                  </span>
                  <strong className={`${styles.mobileSummaryAmount} tabular-nums`}>
                    {formatRublesFromKopecks(summary.totalKopecks)}
                  </strong>
                </div>
                {hasUnresolvedItems && (
                  <p className={styles.mobileSummaryNote}>
                    {summary.needsApprovalCount > 0
                      ? 'Без учёта 1 позиции на согласовании — сумма обновится после решения.'
                      : `Без учёта ${formatPositionCountGenitive(summary.pendingCount)} в подборе — итог может измениться.`}
                  </p>
                )}
              </>
            ) : (
              <div className={styles.mobileSummaryTop}>
                <span className={styles.mobileSummaryLabel}>
                  Стоимость пока неизвестна
                </span>
                <span className={styles.mobileSummaryNote}>
                  Позиции находятся на этапе подбора
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
