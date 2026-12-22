import type { OrderScenario } from '../../types/order';
import { formatPositionCount, formatRublesFromKopecks } from '../../utils/format';
import styles from './ModalDialog.module.css';

interface ApprovalConfirmDialogProps {
  scenario: OrderScenario;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ApprovalConfirmDialog({
  scenario,
  onConfirm,
  onCancel,
}: ApprovalConfirmDialogProps) {
  const { matchedCount, totalKopecks } = scenario.summary;
  const invoiceNumber = scenario.invoice.number ?? 'DEMO-853933';

  return (
    <>
      <p className={styles.paragraph}>
        Вы подтверждаете {formatPositionCount(matchedCount)} по счёту{' '}
        {invoiceNumber} на сумму{' '}
        <b>{formatRublesFromKopecks(totalKopecks)}</b>. Тройник № 10 подберём
        отдельно.
      </p>
      <p className={styles.paragraph}>
        Это учебный сценарий. Данные не отправляются.
      </p>
      <button type="button" className={styles.primaryBtn} onClick={onConfirm}>
        Согласовать {formatPositionCount(matchedCount)}
      </button>
      <button type="button" className={styles.cancelBtn} onClick={onCancel}>
        Отмена
      </button>
    </>
  );
}
