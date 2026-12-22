import { useEffect, useRef } from 'react';
import type {
  AnalogDecision,
  ItemComment,
  OrderScenario,
} from '../../types/order';
import {
  calculateLineTotalKopecks,
  isAnalogApprovalItem,
  isMatchedItem,
  isUnavailableItem,
} from '../../utils/orderCalculations';
import {
  formatRublesFromKopecks,
  formatShippingEta,
} from '../../utils/format';
import { Icon, PipeIllustration } from '../items/Icons';
import { ItemCommentBox } from '../items/ItemCommentBox';
import styles from './ModalDialog.module.css';

export type ModalNavDirection = 'prev' | 'next' | null;

interface ProductDetailDialogProps {
  scenario: OrderScenario;
  itemId: number;
  focusMove: ModalNavDirection;
  comments: readonly ItemComment[];
  onNavigateItem: (nextItemId: number, move: 'prev' | 'next') => void;
  onAnalogDecision: (decision: AnalogDecision) => void;
  onAddComment: (itemId: number, text: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
}

export function ProductDetailDialog({
  scenario,
  itemId,
  focusMove,
  comments,
  onNavigateItem,
  onAnalogDecision,
  onAddComment,
  onDeleteComment,
}: ProductDetailDialogProps) {
  const prevBtnRef = useRef<HTMLButtonElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  const stageItems = scenario.items;
  const count = stageItems.length;
  const index = stageItems.findIndex((item) => item.id === itemId);

  useEffect(() => {
    if (focusMove === 'prev') {
      prevBtnRef.current?.focus();
    } else if (focusMove === 'next') {
      nextBtnRef.current?.focus();
    }
  }, [itemId, focusMove]);

  const item = index >= 0 ? stageItems[index] : undefined;
  const prevItem = count > 0 ? stageItems[(index + count - 1) % count] : undefined;
  const nextItem = count > 0 ? stageItems[(index + 1) % count] : undefined;

  if (!item || !prevItem || !nextItem) {
    return null;
  }

  const prevId = prevItem.id;
  const nextId = nextItem.id;

  const isPricedMatched = scenario.showPrices && isMatchedItem(item);
  const isAnalogProposal = scenario.showPrices && isAnalogApprovalItem(item);
  const isUnavailable = scenario.showPrices && isUnavailableItem(item);
  const isAnalogRejected =
    item.status === 'pending' && item.pendingMode === 'analog_rejected';

  const deliveryLabel =
    scenario.deliveryPhase === 'in_transit'
      ? 'В пути'
      : scenario.deliveryPhase === 'delivered'
        ? 'Доставлено'
        : null;

  const invoiceNumber = scenario.invoice.number ?? 'DEMO-853933';

  return (
    <>
      <div className={styles.details}>
        <PipeIllustration itemId={item.id} className={styles.pipe} />
        <div className={styles.detailsBody}>
          <small className={styles.small}>
            Вы запросили · {item.quantity} {item.unit}
          </small>
          <h3 className={styles.subHeading}>{item.clientName}</h3>
        </div>
      </div>

      {isPricedMatched && (
        <div className={styles.quote}>
          <small className={styles.small}>Предложение поставщика</small>
          <h3 className={styles.subHeading}>{item.supplierName}</h3>
          <small className={styles.small}>Артикул {item.supplierSku}</small>

          {item.approvedAnalogNote && (
            <p className={styles.notice}>{item.approvedAnalogNote}.</p>
          )}

          <dl className={`${styles.pairList} ${styles.calc}`}>
            <div className={styles.pair}>
              <dt>
                {item.quantity} {item.unit} ×{' '}
                {formatRublesFromKopecks(item.unitPriceKopecks)}
              </dt>
              <dd>
                <strong>
                  {formatRublesFromKopecks(calculateLineTotalKopecks(item))}
                </strong>
              </dd>
            </div>
            <div className={styles.pair}>
              <dt>Отгрузка</dt>
              <dd>{formatShippingEta(item.shippingEta)}</dd>
            </div>
            {deliveryLabel && (
              <div className={styles.pair}>
                <dt>Доставка</dt>
                <dd>{deliveryLabel}</dd>
              </div>
            )}
          </dl>

          {scenario.id === 'analog_approval' && item.approvedAnalogNote && (
            <button
              type="button"
              className={styles.auxBtn}
              onClick={() => onAnalogDecision('pending')}
            >
              Изменить решение
            </button>
          )}
        </div>
      )}

      {isAnalogProposal && (
        <div className={styles.quote}>
          <small className={styles.small}>Предложен аналог · требуется решение</small>
          <h3 className={styles.subHeading}>{item.supplierName}</h3>
          <small className={styles.small}>Артикул {item.supplierSku}</small>

          <div className={styles.diffTable}>
            {item.analogDiffs.map((diff) => (
              <div key={diff.label} className={styles.diffItem}>
                <span className={styles.diffLabel}>{diff.label}</span>
                <span className={styles.diffRequested}>
                  Запрос: {diff.requested}
                </span>
                <span className={styles.diffOffered}>
                  Предлагаем: {diff.offered}
                </span>
              </div>
            ))}
          </div>

          <dl className={`${styles.pairList} ${styles.calc}`}>
            <div className={styles.pair}>
              <dt>
                {item.quantity} {item.unit} ×{' '}
                {formatRublesFromKopecks(item.unitPriceKopecks)}
              </dt>
              <dd>
                <strong>
                  {formatRublesFromKopecks(calculateLineTotalKopecks(item))}
                </strong>
              </dd>
            </div>
            <div className={styles.pair}>
              <dt>Отгрузка</dt>
              <dd>{formatShippingEta(item.shippingEta)}</dd>
            </div>
          </dl>

          <div className={styles.notice}>
            Не входит в счёт {invoiceNumber} до вашего подтверждения.
          </div>

          <div className={styles.analogActions}>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => onAnalogDecision('approved')}
            >
              Согласовать замену
            </button>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => onAnalogDecision('rejected')}
            >
              Отклонить
            </button>
          </div>
        </div>
      )}

      {isUnavailable && (
        <div className={styles.quote}>
          <h3 className={styles.subHeading}>Нет у поставщиков</h3>
          <p className={styles.paragraph}>{item.unavailableReason}</p>
          <div className={styles.notice}>
            Исключена из счёта {invoiceNumber}.
          </div>
        </div>
      )}

      {!isPricedMatched &&
        !isAnalogProposal &&
        !isUnavailable &&
        !scenario.isRequestedOnly && (
          <div className={styles.quote}>
            <h3 className={styles.subHeading}>
              {scenario.id === 'working'
                ? 'В работе'
                : isAnalogRejected
                  ? 'Подбираем другой вариант'
                  : 'На подборе'}
            </h3>
            <p className={styles.paragraph}>
              Уточняем наличие у поставщиков. Цена и срок отгрузки пока
              неизвестны.
            </p>
            {scenario.showPrices && (
              <div className={styles.notice}>
                Не входит в счёт {invoiceNumber}.
              </div>
            )}
            {scenario.id === 'analog_approval' && isAnalogRejected && (
                <button
                  type="button"
                  className={styles.auxBtn}
                  onClick={() => onAnalogDecision('pending')}
                >
                  Вернуть аналог на рассмотрение
                </button>
              )}
          </div>
        )}

      <ItemCommentBox
        scenarioId={scenario.id}
        itemId={item.id}
        comments={comments}
        onAddComment={onAddComment}
        onDeleteComment={onDeleteComment}
      />

      <div className={styles.dialogEnd}>
        <small className={styles.small}>
          {index + 1} из {count}
        </small>
        <div className={styles.arrows}>
          <button
            ref={prevBtnRef}
            type="button"
            className={styles.arrowBtn}
            aria-label="Предыдущая позиция"
            onClick={() => onNavigateItem(prevId, 'prev')}
          >
            <Icon name="left" className={styles.arrowIcon} />
          </button>
          <button
            ref={nextBtnRef}
            type="button"
            className={styles.arrowBtn}
            aria-label="Следующая позиция"
            onClick={() => onNavigateItem(nextId, 'next')}
          >
            <Icon name="right" className={styles.arrowIcon} />
          </button>
        </div>
      </div>
    </>
  );
}
