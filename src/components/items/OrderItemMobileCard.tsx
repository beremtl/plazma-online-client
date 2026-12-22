import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Search,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import type { AnalogDecision, ItemComment, OrderItem } from '../../types/order';
import {
  calculateLineTotalKopecks,
  isAnalogApprovalItem,
  isExtendedShippingEta,
  isMatchedItem,
  isUnavailableItem,
} from '../../utils/orderCalculations';
import {
  formatRublesFromKopecks,
  formatShippingEta,
} from '../../utils/format';
import { getPendingCopy } from './itemHelpers';
import { ItemCommentBox } from './ItemCommentBox';
import styles from '../OrderItemsSection.module.css';

interface OrderItemMobileCardProps {
  item: OrderItem;
  isHighlighted: boolean;
  comments: readonly ItemComment[];
  onAnalogDecision: (decision: AnalogDecision) => void;
  onAddComment: (itemId: number, text: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
}

export function OrderItemMobileCard({
  item,
  isHighlighted,
  comments,
  onAnalogDecision,
  onAddComment,
  onDeleteComment,
}: OrderItemMobileCardProps) {
  const highlightClass = isHighlighted ? styles.rowHighlighted : '';

  if (isMatchedItem(item)) {
    const lineTotal = calculateLineTotalKopecks(item);
    const extendedEta = isExtendedShippingEta(item.shippingEta);

    return (
      <li
        data-item-id={item.id}
        className={`${styles.mobileCard} ${highlightClass}`}
      >
        <div className={styles.mobileCardTop}>
          <div className={styles.mobileIndexGroup}>
            <span className={`${styles.mobileIndex} tabular-nums`}>
              Позиция №&nbsp;{item.id}
            </span>
            <span className={styles.mobileMatchedBadge}>
              <CheckCircle2 size={12} aria-hidden="true" />
              Подобран
            </span>
            {item.isDemoMock && (
              <span className={styles.demoItemTag}>
                <Sparkles size={11} aria-hidden="true" />
                Демо
              </span>
            )}
          </div>
          <span className={styles.skuTag}>Арт.&nbsp;{item.supplierSku}</span>
        </div>

        <div className={styles.mobileNames}>
          <div className={styles.mobileNameBlock}>
            <span className={styles.lineRoleLabel}>Вы запросили</span>
            <p className={styles.clientName}>{item.clientName}</p>
          </div>
          <div className={styles.mobileOfferBlock}>
            <span className={styles.lineRoleOffer}>Предлагаем</span>
            <p className={styles.supplierName}>{item.supplierName}</p>
            {item.approvedAnalogNote && (
              <div className={styles.approvedNoteRow}>
                <span className={styles.approvedNote}>
                  <CheckCircle2 size={12} aria-hidden="true" />
                  {item.approvedAnalogNote}
                </span>
                <button
                  type="button"
                  className={`${styles.inlineActionLink} no-print`}
                  onClick={() => onAnalogDecision('pending')}
                >
                  Изменить
                </button>
              </div>
            )}
          </div>
        </div>

        <dl className={styles.mobileMetrics}>
          <div className={styles.mobileMetric}>
            <dt>Количество</dt>
            <dd className="tabular-nums">
              {item.quantity}&nbsp;{item.unit}
            </dd>
          </div>
          <div className={styles.mobileMetric}>
            <dt>Цена за ед.</dt>
            <dd className="tabular-nums">
              {formatRublesFromKopecks(item.unitPriceKopecks)}
            </dd>
          </div>
          <div className={`${styles.mobileMetric} ${styles.mobileMetricTotal}`}>
            <dt>Сумма</dt>
            <dd className="tabular-nums">{formatRublesFromKopecks(lineTotal)}</dd>
          </div>
        </dl>

        <div className={styles.mobileShippingRow}>
          <span className={styles.mobileShippingLabel}>Срок отгрузки:</span>
          <span
            className={`${styles.etaBadge} ${
              extendedEta ? styles.etaBadgeExtended : styles.etaBadgeStandard
            }`}
          >
            <Truck size={13} aria-hidden="true" />
            <span>{formatShippingEta(item.shippingEta)}</span>
          </span>
        </div>

        <ItemCommentBox
          itemId={item.id}
          comments={comments}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      </li>
    );
  }

  if (isAnalogApprovalItem(item)) {
    const proposedTotal = calculateLineTotalKopecks(item);

    return (
      <li
        data-item-id={item.id}
        className={`${styles.mobileCard} ${styles.mobileCardApproval} ${highlightClass}`}
      >
        <div className={styles.mobileCardTop}>
          <span className={`${styles.mobileIndex} tabular-nums`}>
            Позиция №&nbsp;{item.id}
          </span>
          <span className={styles.approvalStatusBadge}>
            <AlertTriangle size={12} aria-hidden="true" />
            Согласование аналога
          </span>
        </div>

        <div className={styles.mobileNames}>
          <div className={styles.mobileNameBlock}>
            <span className={styles.lineRoleLabel}>Вы запросили</span>
            <p className={styles.clientNameStrong}>{item.clientName}</p>
          </div>

          <div className={styles.analogCard}>
            <div className={styles.analogHeader}>
              <span className={styles.lineRoleOffer}>Предлагаем аналог</span>
              <span className={styles.skuTag}>Арт.&nbsp;{item.supplierSku}</span>
            </div>
            <p className={styles.supplierName}>{item.supplierName}</p>
            <dl className={styles.diffList}>
              {item.analogDiffs.map((diff) => (
                <div key={diff.label} className={styles.diffRow}>
                  <dt>{diff.label}:</dt>
                  <dd>
                    <span className={styles.diffRequested}>{diff.requested}</span>
                    <span className={styles.diffArrow} aria-hidden="true">
                      →
                    </span>
                    <span className={styles.diffOffered}>{diff.offered}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <dl className={styles.mobileMetrics}>
          <div className={styles.mobileMetric}>
            <dt>Количество</dt>
            <dd className="tabular-nums">
              {item.quantity}&nbsp;{item.unit}
            </dd>
          </div>
          <div className={styles.mobileMetric}>
            <dt>Цена аналога</dt>
            <dd className="tabular-nums">
              {formatRublesFromKopecks(item.unitPriceKopecks)}
            </dd>
          </div>
          <div className={styles.mobileMetric}>
            <dt>Сумма (до решения)</dt>
            <dd className={`${styles.cellPendingSum} tabular-nums`}>
              {formatRublesFromKopecks(proposedTotal)}
            </dd>
          </div>
        </dl>

        <div className={`${styles.analogActions} no-print`}>
          <button
            type="button"
            className={styles.approveBtn}
            onClick={() => onAnalogDecision('approved')}
          >
            <Check size={14} aria-hidden="true" />
            Согласовать замену
          </button>
          <button
            type="button"
            className={styles.rejectBtn}
            onClick={() => onAnalogDecision('rejected')}
          >
            <X size={14} aria-hidden="true" />
            Отклонить
          </button>
        </div>

        <ItemCommentBox
          itemId={item.id}
          comments={comments}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      </li>
    );
  }

  if (isUnavailableItem(item)) {
    return (
      <li
        data-item-id={item.id}
        className={`${styles.mobileCard} ${styles.mobileCardUnavailable} ${highlightClass}`}
      >
        <div className={styles.mobileCardTop}>
          <span className={`${styles.mobileIndex} tabular-nums`}>
            Позиция №&nbsp;{item.id}
          </span>
          <span className={styles.unavailableStatusBadge}>
            <Ban size={12} aria-hidden="true" />
            Нет у поставщиков
          </span>
        </div>

        <div className={styles.mobileNames}>
          <div className={styles.mobileNameBlock}>
            <span className={styles.lineRoleLabel}>Вы запросили</span>
            <p className={styles.clientNameStrong}>{item.clientName}</p>
          </div>
          <p className={styles.unavailableDetail}>{item.unavailableReason}</p>
        </div>

        <dl className={styles.mobileMetrics}>
          <div className={styles.mobileMetric}>
            <dt>Количество</dt>
            <dd className="tabular-nums">
              {item.quantity}&nbsp;{item.unit}
            </dd>
          </div>
          <div className={styles.mobileMetric}>
            <dt>Цена</dt>
            <dd className={styles.cellPendingValue}>—</dd>
          </div>
          <div className={styles.mobileMetric}>
            <dt>Сумма</dt>
            <dd className={styles.cellUnavailableSum}>Исключена</dd>
          </div>
        </dl>

        <ItemCommentBox
          itemId={item.id}
          comments={comments}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      </li>
    );
  }

  const pendingCopy = getPendingCopy(item);

  return (
    <li
      data-item-id={item.id}
      className={`${styles.mobileCard} ${styles.mobileCardPending} ${highlightClass}`}
    >
      <div className={styles.mobileCardTop}>
        <span className={`${styles.mobileIndex} tabular-nums`}>
          Позиция №&nbsp;{item.id}
        </span>
        <span className={styles.pendingStatusBadge}>
          {item.pendingMode === 'searching' ? (
            <Search size={12} aria-hidden="true" />
          ) : (
            <Clock3 size={12} aria-hidden="true" />
          )}
          {pendingCopy.badge}
        </span>
      </div>

      <div className={styles.mobileNames}>
        <div className={styles.mobileNameBlock}>
          <span className={styles.lineRoleLabel}>Вы запросили</span>
          <p className={styles.clientNameStrong}>{item.clientName}</p>
        </div>
        <p className={styles.pendingDetail}>{pendingCopy.detail}</p>
        {item.pendingMode === 'analog_rejected' && (
          <button
            type="button"
            className={`${styles.inlineActionLink} no-print`}
            onClick={() => onAnalogDecision('pending')}
          >
            <RotateCcw size={12} aria-hidden="true" />
            Вернуть аналог на рассмотрение
          </button>
        )}
      </div>

      <dl className={styles.mobileMetrics}>
        <div className={styles.mobileMetric}>
          <dt>Количество</dt>
          <dd className="tabular-nums">
            {item.quantity}&nbsp;{item.unit}
          </dd>
        </div>
        <div className={styles.mobileMetric}>
          <dt>Цена</dt>
          <dd className={styles.cellPendingValue}>Уточняется</dd>
        </div>
        <div className={styles.mobileMetric}>
          <dt>Сумма</dt>
          <dd className={styles.cellPendingSum}>Не входит в сумму</dd>
        </div>
      </dl>

      <div className={styles.mobileShippingRow}>
        <span className={styles.mobileShippingLabel}>Срок отгрузки:</span>
        <span className={styles.etaPending}>{pendingCopy.etaLabel}</span>
      </div>

      <ItemCommentBox
        itemId={item.id}
        comments={comments}
        onAddComment={onAddComment}
        onDeleteComment={onDeleteComment}
      />
    </li>
  );
}
