import { useId, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  Copy,
  Info,
  PackageCheck,
} from 'lucide-react';
import type { OrderScenario } from '../types/order';
import styles from './OrderHeader.module.css';

interface OrderHeaderProps {
  scenario: OrderScenario;
}

export function OrderHeader({ scenario }: OrderHeaderProps) {
  const [isRequisitesOpen, setIsRequisitesOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelId = useId();
  const { payer, summary, orderNumber } = scenario;

  const handleCopyRequisites = async () => {
    const text = [
      `Плательщик: ${payer.name}`,
      `ИНН: ${payer.inn}`,
      `КПП: ${payer.kpp}`,
      `Адрес: ${payer.address}`,
      `Email: ${payer.email}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API может быть недоступен в ограниченных контекстах — не ломаем UI
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.brandBar}>
        <div className={styles.brandInner}>
          <div className={styles.brandIdentity}>
            <span className={styles.logoMark} aria-hidden="true">
              П
            </span>
            <div className={styles.brandText}>
              <span className={styles.brandName}>Плазма Онлайн</span>
              <span className={styles.brandDivider} aria-hidden="true">
                /
              </span>
              <span className={styles.brandSection}>Кабинет покупателя</span>
            </div>
          </div>

          <span className={styles.trainingPill}>
            <Info size={13} aria-hidden="true" />
            Учебные данные
          </span>
        </div>
      </div>

      <div className={styles.orderStrip}>
        <div className={styles.orderMainRow}>
          <div className={styles.titleBlock}>
            <div className={styles.headingLine}>
              <h1 className={styles.title}>
                Заявка <span className="tabular-nums">№&nbsp;{orderNumber}</span>
              </h1>
              <span
                className={`${styles.progressPill} ${
                  summary.matchedCount === summary.totalCount
                    ? styles.progressPillDone
                    : summary.matchedCount > 0
                      ? styles.progressPillPartial
                      : styles.progressPillInitial
                }`}
              >
                <PackageCheck size={15} aria-hidden="true" />
                <span className="tabular-nums">
                  Подобрано {summary.matchedCount} из {summary.totalCount} позиций
                </span>
              </span>
            </div>

            <div className={styles.payerRow}>
              <span className={styles.payerSummary}>
                <Building2 size={16} className={styles.payerIcon} aria-hidden="true" />
                <span className={styles.payerLabel}>Плательщик:</span>
                <strong className={styles.payerName}>{payer.name}</strong>
              </span>

              <button
                type="button"
                className={`${styles.requisitesToggle} no-print`}
                aria-expanded={isRequisitesOpen}
                aria-controls={panelId}
                onClick={() => setIsRequisitesOpen((prev) => !prev)}
              >
                <span>{isRequisitesOpen ? 'Скрыть реквизиты' : 'Реквизиты'}</span>
                <ChevronDown
                  size={15}
                  className={`${styles.chevron} ${
                    isRequisitesOpen ? styles.chevronOpen : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>

        {isRequisitesOpen && (
          <section
            id={panelId}
            className={styles.requisitesPanel}
            aria-label="Реквизиты покупателя и плательщика"
          >
            <div className={styles.requisitesHeader}>
              <h2 className={styles.requisitesTitle}>Реквизиты покупателя / плательщика</h2>
              <button
                type="button"
                className={styles.copyButton}
                onClick={handleCopyRequisites}
              >
                {copied ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    Скопировано
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" />
                    Копировать реквизиты
                  </>
                )}
              </button>
            </div>

            <dl className={styles.requisitesGrid}>
              <div className={styles.requisiteField}>
                <dt>Организация</dt>
                <dd>{payer.name}</dd>
              </div>
              <div className={styles.requisiteField}>
                <dt>ИНН</dt>
                <dd className={styles.codeValue}>{payer.inn}</dd>
              </div>
              <div className={styles.requisiteField}>
                <dt>КПП</dt>
                <dd className={styles.codeValue}>{payer.kpp}</dd>
              </div>
              <div className={styles.requisiteField}>
                <dt>Адрес</dt>
                <dd>{payer.address}</dd>
              </div>
              <div className={styles.requisiteField}>
                <dt>Электронная почта</dt>
                <dd>{payer.email}</dd>
              </div>
            </dl>

            <p className={styles.requisitesNote}>
              <Info size={14} aria-hidden="true" />
              <span>{payer.note}</span>
            </p>
          </section>
        )}
      </div>
    </header>
  );
}
