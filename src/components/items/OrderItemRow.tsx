import type { OrderItem, OrderScenario } from '../../types/order';
import {
  calculateLineTotalKopecks,
  isMatchedItem,
} from '../../utils/orderCalculations';
import { formatRublesFromKopecks } from '../../utils/format';
import { Icon } from './Icons';
import {
  getRowEtaLabel,
  getUnpricedCostLabel,
  getUnpricedSubLabel,
} from './itemHelpers';
import styles from '../OrderItemsSection.module.css';

interface OrderItemRowProps {
  item: OrderItem;
  scenario: OrderScenario;
  commentCount: number;
  onOpenItem: (itemId: number) => void;
}

export function OrderItemRow({
  item,
  scenario,
  commentCount,
  onOpenItem,
}: OrderItemRowProps) {
  const isPriced = scenario.showPrices && isMatchedItem(item);
  const title = isPriced ? item.supplierName : item.clientName;
  const baseSub = isPriced
    ? `Запрос · ${item.clientName}`
    : getUnpricedSubLabel(item, scenario);

  const sub =
    commentCount > 0
      ? baseSub
        ? `${baseSub} · Комментариев: ${commentCount}`
        : `Комментариев: ${commentCount}`
      : baseSub;

  const etaLabel = getRowEtaLabel(item, scenario);

  const rowClassName = [
    styles.line,
    scenario.isRequestedOnly
      ? styles.requested
      : !isPriced
        ? styles.pending
        : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={rowClassName}
      data-item-id={item.id}
      aria-haspopup="dialog"
      onClick={() => onOpenItem(item.id)}
    >
      <span className={styles.num}>{String(item.id).padStart(2, '0')}</span>

      <span className={styles.name}>
        <b>{title}</b>
        {sub && <small className={styles.sub}>{sub}</small>}
      </span>

      <span className={styles.qty}>
        {item.quantity} {item.unit}
        {isPriced && (
          <>
            {' × '}
            {formatRublesFromKopecks(item.unitPriceKopecks)}
            {etaLabel && <small className={styles.eta}>{etaLabel}</small>}
          </>
        )}
      </span>

      {!scenario.isRequestedOnly && (
        <span className={styles.cost}>
          {isPriced
            ? formatRublesFromKopecks(calculateLineTotalKopecks(item))
            : getUnpricedCostLabel(item, scenario)}
        </span>
      )}

      <Icon name="right" className={styles.chev} />
    </button>
  );
}
