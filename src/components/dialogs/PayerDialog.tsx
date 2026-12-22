import { useEffect, useState } from 'react';
import type { PayerInfo } from '../../types/order';
import { Icon } from '../items/Icons';
import styles from './ModalDialog.module.css';

interface PayerDialogProps {
  payer: PayerInfo;
}

export function PayerDialog({ payer }: PayerDialogProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    const text = [
      `Плательщик: ${payer.name}`,
      `ИНН: ${payer.inn}`,
      `КПП: ${payer.kpp}`,
      `Адрес: ${payer.address}`,
      `Почта: ${payer.email}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // В ограниченных контекстах буфер может быть недоступен
    }
  };

  return (
    <>
      <h3 className={styles.subHeading}>{payer.name}</h3>
      <dl className={styles.pairList}>
        <div className={styles.pair}>
          <dt>ИНН</dt>
          <dd>{payer.inn}</dd>
        </div>
        <div className={styles.pair}>
          <dt>КПП</dt>
          <dd>{payer.kpp}</dd>
        </div>
        <div className={styles.pair}>
          <dt>Адрес</dt>
          <dd>{payer.address}</dd>
        </div>
        <div className={styles.pair}>
          <dt>Почта</dt>
          <dd>{payer.email}</dd>
        </div>
      </dl>
      <div className={styles.payerActions}>
        <small className={styles.small}>Учебные данные</small>
        <button
          type="button"
          className={styles.auxBtn}
          style={{ marginTop: 0 }}
          onClick={handleCopy}
        >
          <Icon name={copied ? 'check' : 'copy'} className={styles.auxIcon} />
          <span>{copied ? 'Реквизиты скопированы' : 'Копировать реквизиты'}</span>
        </button>
      </div>
    </>
  );
}
