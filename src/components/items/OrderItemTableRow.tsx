import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Clock3,
  CornerDownRight,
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

interface OrderItemTableRowProps {
  item: OrderItem;
  isHighlighted: boolean;
  hiddenOnScreen: boolean;
  comments: readonly ItemComment[];
  onAnalogDecision: (decision: AnalogDecision) => void;
  onAddComment: (itemId: number, text: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
}

export function OrderItemTableRow({
  item,
  isHighlighted,
  hiddenOnScreen,
  comments,
  onAnalogDecision,
  onAddComment,
  onDeleteComment,
}: OrderItemTableRowProps) {
  const hiddenClass = hiddenOnScreen ? styles.hiddenOnScreen : '';
  const highlightClass = isHighlighted ? styles.rowHighlighted : '';

  if (isMatchedItem(item)) {
    const lineTotal = calculateLineTotalKopecks(item);
    const extendedEta = isExtendedShippingEta(item.shippingEta);

    return (
      <tr
        data-item-id={item.id}
        className={`${styles.rowMatched} ${highlightClass} ${hiddenClass}`}
      >
        <td className={`${styles.cellIndex} tabular-nums`}>{item.id}</td>
        <td className={styles.cellNames}>
          <div className={styles.clientLine}>
            <span className={styles.lineRoleLabel}>Вы запросили</span>
            <span className={styles.clientName}>{item.clientName}</span>
          </div>
          <div className={styles.supplierLine}>
            <CornerDownRight
              size={14}
              className={`${styles.connectorIcon} no-print`}
              aria-hidden="true"
            />
            <div className={styles.supplierContent}>
              <div className={styles.supplierMeta}>
                <span className={styles.lineRoleOffer}>Предлагаем</span>
                <span className={styles.skuTag}>Арт.&nbsp;{item.supplierSku}</span>
                {item.isDemoMock && (
                  <span className={`${styles.demoItemTag} no-print`}>
                    <Sparkles size={11} aria-hidden="true" />
                    Демо-подбор
                  </span>
                )}
              </div>
              <span className={styles.supplierName}>{item.supplierName}</span>
              {item.approvedAnalogNote && (
                <div className={styles.approvedNoteRow}>
                  <span className={styles.approvedNote}>
                    <CheckCircle2 size={13} aria-hidden="true" />
                    {item.approvedAnalogNote}
                  </span>
                  <button
                    type="button"
                    className={`${styles.inlineActionLink} no-print`}
                    onClick={() => onAnalogDecision('pending')}
                  >
                    Изменить решение
                  </button>
                </div>
              )}
            </div>
          </div>
          <ItemCommentBox
            itemId={item.id}
            comments={comments}
            onAddComment={onAddComment}
            onDeleteComment={onDeleteComment}
          />
        </td>
        <td className={`${styles.cellNumeric} tabular-nums`}>
          {item.quantity}&nbsp;{item.unit}
        </td>
        <td className={`${styles.cellNumeric} tabular-nums`}>
          {formatRublesFromKopecks(item.unitPriceKopecks)}
        </td>
        <td className={`${styles.cellNumeric} ${styles.cellTotal} tabular-nums`}>
          {formatRublesFromKopecks(lineTotal)}
        </td>
        <td className={styles.cellShipping}>
          <span
            className={`${styles.etaBadge} ${
              extendedEta ? styles.etaBadgeExtended : styles.etaBadgeStandard
            }`}
          >
            <Truck size={13} className="no-print" aria-hidden="true" />
            <span>{formatShippingEta(item.shippingEta)}</span>
          </span>
        </td>
      </tr>
    );
  }

  if (isAnalogApprovalItem(item)) {
    const proposedTotal = calculateLineTotalKopecks(item);

    return (
      <tr
        data-item-id={item.id}
        className={`${styles.rowApproval} ${highlightClass} ${hiddenClass}`}
      >
        <td className={`${styles.cellIndex} tabular-nums`}>{item.id}</td>
        <td className={styles.cellNames}>
          <div className={styles.clientLine}>
            <span className={styles.lineRoleLabel}>Вы запросили</span>
            <span className={styles.clientNameStrong}>{item.clientName}</span>
          </div>

          <div className={styles.analogCard}>
            <div className={styles.analogHeader}>
              <span className={styles.approvalStatusBadge}>
                <AlertTriangle size={12} aria-hidden="true" />
                Требуется согласование аналога
              </span>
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

            <div className={`${styles.analogActions} no-print`}>
              <button
                type="button"
                className={styles.approveBtn}
                onClick={() => onAnalogDecision('approved')}
              >
                <Check size={14} aria-hidden="true" />
                Согласовать замену (+{formatRublesFromKopecks(proposedTotal)})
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
          </div>
          <ItemCommentBox
            itemId={item.id}
            comments={comments}
            onAddComment={onAddComment}
            onDeleteComment={onDeleteComment}
          />
        </td>
        <td className={`${styles.cellNumeric} tabular-nums`}>
          {item.quantity}&nbsp;{item.unit}
        </td>
        <td className={`${styles.cellNumeric} tabular-nums`}>
          <span className={styles.proposedPrice}>
            {formatRublesFromKopecks(item.unitPriceKopecks)}
          </span>
        </td>
        <td className={`${styles.cellNumeric} ${styles.cellPendingSum}`}>
          <span className="tabular-nums">
            {formatRublesFromKopecks(proposedTotal)}
          </span>
          <span className={styles.approvalSumNote}>Не в сумме до решения</span>
        </td>
        <td className={styles.cellShipping}>
          <span className={`${styles.etaBadge} ${styles.etaBadgeExtended}`}>
            <Truck size={13} className="no-print" aria-hidden="true" />
            <span>{formatShippingEta(item.shippingEta)}</span>
          </span>
        </td>
      </tr>
    );
  }

  if (isUnavailableItem(item)) {
    return (
      <tr
        data-item-id={item.id}
        className={`${styles.rowUnavailable} ${highlightClass} ${hiddenClass}`}
      >
        <td className={`${styles.cellIndex} tabular-nums`}>{item.id}</td>
        <td className={styles.cellNames}>
          <div className={styles.clientLine}>
            <span className={styles.lineRoleLabel}>Вы запросили</span>
            <span className={styles.clientNameStrong}>{item.clientName}</span>
          </div>
          <div className={styles.unavailableCallout}>
            <span className={styles.unavailableStatusBadge}>
              <Ban size={12} aria-hidden="true" />
              Нет у поставщиков
            </span>
            <span className={styles.unavailableDetail}>
              {item.unavailableReason}
            </span>
          </div>
          <ItemCommentBox
            itemId={item.id}
            comments={comments}
            onAddComment={onAddComment}
            onDeleteComment={onDeleteComment}
          />
        </td>
        <td className={`${styles.cellNumeric} tabular-nums`}>
          {item.quantity}&nbsp;{item.unit}
        </td>
        <td className={`${styles.cellNumeric} ${styles.cellPendingValue}`}>—</td>
        <td className={`${styles.cellNumeric} ${styles.cellUnavailableSum}`}>
          Исключена из счёта
        </td>
        <td className={styles.cellShipping}>
          <span className={styles.etaPending}>Нет отгрузки</span>
        </td>
      </tr>
    );
  }

  const pendingCopy = getPendingCopy(item);

  return (
    <tr
      data-item-id={item.id}
      className={`${styles.rowPending} ${highlightClass} ${hiddenClass}`}
    >
      <td className={`${styles.cellIndex} tabular-nums`}>{item.id}</td>
      <td className={styles.cellNames}>
        <div className={styles.clientLine}>
          <span className={styles.lineRoleLabel}>Вы запросили</span>
          <span className={styles.clientNameStrong}>{item.clientName}</span>
        </div>
        <div className={styles.pendingCallout}>
          <span className={styles.pendingStatusBadge}>
            {item.pendingMode === 'searching' ? (
              <Search size={12} aria-hidden="true" />
            ) : (
              <Clock3 size={12} aria-hidden="true" />
            )}
            {pendingCopy.badge}
          </span>
          <span className={styles.pendingDetail}>{pendingCopy.detail}</span>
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
        <ItemCommentBox
          itemId={item.id}
          comments={comments}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      </td>
      <td className={`${styles.cellNumeric} tabular-nums`}>
        {item.quantity}&nbsp;{item.unit}
      </td>
      <td className={`${styles.cellNumeric} ${styles.cellPendingValue}`}>
        Уточняется
      </td>
      <td className={`${styles.cellNumeric} ${styles.cellPendingSum}`}>
        Не входит в сумму
      </td>
      <td className={styles.cellShipping}>
        <span className={styles.etaPending}>{pendingCopy.etaLabel}</span>
      </td>
    </tr>
  );
}
