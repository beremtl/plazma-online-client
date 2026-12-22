import type { PayerInfo } from '../types/order';
import { Icon } from './items/Icons';
import styles from './OrderHeader.module.css';

interface OrderHeaderProps {
  orderNumber: string;
  payer: PayerInfo;
  onOpenPayer: () => void;
}

export function OrderHeader({
  orderNumber,
  payer,
  onOpenPayer,
}: OrderHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.inner}`}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">
            П
          </span>
          <span>Плазма Онлайн</span>
        </div>

        <button
          type="button"
          className={`${styles.payer} no-print`}
          title="Показать реквизиты"
          aria-haspopup="dialog"
          onClick={onOpenPayer}
        >
          <span>{payer.name}</span>
          <Icon name="down" className={styles.chevron} />
        </button>

        <div className={styles.printPayer}>
          <strong>Заявка № {orderNumber}</strong> · {payer.name} · ИНН{' '}
          {payer.inn} / КПП {payer.kpp} · {payer.address}
        </div>
      </div>
    </header>
  );
}
