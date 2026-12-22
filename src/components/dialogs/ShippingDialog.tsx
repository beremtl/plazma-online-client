import type { OrderScenario, ShippingEtaGroup } from '../../types/order';
import {
  formatPositionCount,
  formatRublesFromKopecks,
  formatShippingEta,
} from '../../utils/format';
import styles from './ModalDialog.module.css';

interface ShippingDialogProps {
  scenario: OrderScenario;
  onOpenItem: (itemId: number) => void;
}

function formatItemRange(itemIds: readonly number[]): string {
  if (itemIds.length === 0) {
    return '';
  }
  const min = Math.min(...itemIds);
  const max = Math.max(...itemIds);
  if (min === max) {
    return `Позиция ${min}`;
  }
  return `Позиции ${min}–${max}`;
}

function getBatchCategoryHint(group: ShippingEtaGroup): string {
  if (!group.isExtended) {
    return 'трубы и фитинги';
  }
  if (group.itemIds.includes(10)) {
    return 'труба, клапан и тройник';
  }
  return 'труба и клапан';
}

function capitalizeFirst(value: string): string {
  return value.length > 0
    ? value.charAt(0).toUpperCase() + value.slice(1)
    : value;
}

export function getShippingDialogTitle(scenario: OrderScenario): string {
  if (scenario.deliveryPhase === 'in_transit') {
    return 'Состав доставки';
  }
  if (scenario.deliveryPhase === 'delivered') {
    return 'Полученные товары';
  }
  return 'Сроки отгрузки';
}

export function ShippingDialog({
  scenario,
  onOpenItem,
}: ShippingDialogProps) {
  const { shippingEtaGroups, pendingCount, needsApprovalCount } =
    scenario.summary;
  const isDeliveryOrLater =
    scenario.deliveryPhase === 'in_transit' ||
    scenario.deliveryPhase === 'delivered';
  const deliveryStatusLower =
    scenario.deliveryPhase === 'in_transit' ? 'в пути' : 'доставлено';

  const hasExcludedTenth =
    !isDeliveryOrLater &&
    scenario.deliveryPhase !== 'preparing' &&
    (pendingCount > 0 || needsApprovalCount > 0) &&
    scenario.items.some((item) => item.id === 10);

  return (
    <>
      {shippingEtaGroups.map((group) => {
        const cleanEtaTitle = formatShippingEta(group.eta).replace(
          /\s+после оплаты$/i,
          '',
        );
        const category = getBatchCategoryHint(group);
        const title = isDeliveryOrLater
          ? formatItemRange(group.itemIds)
          : cleanEtaTitle;
        const description = isDeliveryOrLater
          ? `${capitalizeFirst(category)} · ${deliveryStatusLower}`
          : `${formatPositionCount(group.itemCount)} · ${category}`;

        return (
          <div key={group.eta} className={styles.batch}>
            <div className={styles.batchRow}>
              <strong>{title}</strong>
              <b>{formatRublesFromKopecks(group.totalKopecks)}</b>
            </div>
            <p>{description}</p>
          </div>
        );
      })}

      {!isDeliveryOrLater && (
        <small className={styles.small}>Сроки считаются с момента оплаты.</small>
      )}

      {hasExcludedTenth && (
        <>
          <p className={styles.paragraph}>
            Позиция № 10 не включена. Срок уточним после подбора.
          </p>
          <button
            type="button"
            className={styles.auxBtn}
            onClick={() => onOpenItem(10)}
          >
            Открыть позицию № 10
          </button>
        </>
      )}
    </>
  );
}
