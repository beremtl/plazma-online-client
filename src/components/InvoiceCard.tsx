import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  Info,
  Layers,
  MinusCircle,
  RotateCcw,
  Truck,
} from 'lucide-react';
import type { OrderScenario, PaymentStatus, ScenarioId } from '../types/order';
import {
  formatPositionCount,
  formatRublesFromKopecks,
  formatShippingEta,
} from '../utils/format';
import { DEFAULT_SCENARIO_ID } from '../data/scenarios';
import styles from './InvoiceCard.module.css';

interface InvoiceCardProps {
  scenario: OrderScenario;
  onSelectScenario: (id: ScenarioId) => void;
  onJumpToItem: (itemId: number) => void;
}

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: 'neutral' | 'warning' | 'success' }
> = {
  not_issued: {
    label: 'Счёт не выставлен',
    tone: 'neutral',
  },
  unpaid: {
    label: 'Не оплачен',
    tone: 'warning',
  },
  paid: {
    label: 'Оплачен',
    tone: 'success',
  },
};

export function InvoiceCard({
  scenario,
  onSelectScenario,
  onJumpToItem,
}: InvoiceCardProps) {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isRevisionsOpen, setIsRevisionsOpen] = useState(false);
  const revisionsPanelId = useId();
  const {
    summary,
    invoice,
    paymentStatus,
    vatNote,
    offerValidityNote,
    revisions,
    focusItemId,
  } = scenario;
  const paymentMeta = PAYMENT_STATUS_META[paymentStatus];

  const hasMatchedItems = summary.matchedCount > 0;
  const hasUnresolvedItems =
    summary.pendingCount > 0 || summary.needsApprovalCount > 0;
  const isFinalWithUnavailable =
    hasMatchedItems && !hasUnresolvedItems && summary.unavailableCount > 0;
  const hasMultipleBatches = summary.shippingEtaGroups.length > 1;
  const hasMultipleRevisions = revisions.length > 1;

  // Автоматически раскрываем историю версий, когда появилась 2-я ревизия (после согласования или на 10/10)
  useEffect(() => {
    setIsRevisionsOpen(hasMultipleRevisions);
  }, [hasMultipleRevisions, scenario.id]);

  const handleDownloadClick = () => {
    if (!invoice.url) {
      return;
    }
    setDownloadError(null);

    void fetch(invoice.url, { method: 'HEAD' })
      .then((response) => {
        if (!response.ok) {
          setDownloadError(
            'Не удалось получить PDF-файл счёта. Попробуйте обновить страницу.',
          );
        }
      })
      .catch(() => {
        // В локальном/ограниченном окружении не блокируем нативную ссылку download
      });
  };

  return (
    <aside className={styles.card} aria-labelledby="invoice-card-heading">
      <div className={styles.headerRow}>
        <div className={styles.headingGroup}>
          <span className={styles.eyebrow}>Счёт и оплата</span>
          <h2 id="invoice-card-heading" className={styles.invoiceTitle}>
            {invoice.number ? (
              <>
                Счёт <span className="tabular-nums">№&nbsp;{invoice.number}</span>
              </>
            ) : invoice.availability === 'pending_reissue' ? (
              'Требуется обновлённый счёт'
            ) : (
              'Счёт ещё не выставлен'
            )}
          </h2>
        </div>

        <span
          className={`${styles.paymentBadge} ${
            paymentMeta.tone === 'success'
              ? styles.paymentSuccess
              : paymentMeta.tone === 'warning'
                ? styles.paymentWarning
                : styles.paymentNeutral
          }`}
        >
          {paymentMeta.tone === 'success' ? (
            <CheckCircle2 size={14} aria-hidden="true" />
          ) : paymentMeta.tone === 'warning' ? (
            <Clock3 size={14} aria-hidden="true" />
          ) : (
            <MinusCircle size={14} aria-hidden="true" />
          )}
          <span>Оплата: {paymentMeta.label}</span>
        </span>
      </div>

      <div className={styles.amountBlock}>
        {hasMatchedItems ? (
          <>
            <span className={styles.amountCaption}>
              {hasUnresolvedItems
                ? `Предварительно по ${summary.matchedCount} из ${summary.totalCount} позиций`
                : isFinalWithUnavailable
                  ? `Итого по ${summary.matchedCount} доступным позициям`
                  : `По всем ${summary.totalCount} позициям`}
            </span>
            <p className={`${styles.amountValue} tabular-nums`}>
              {formatRublesFromKopecks(summary.totalKopecks)}
            </p>
            <p className={styles.vatNote}>{vatNote}</p>
            {offerValidityNote && (
              <p className={styles.validityRow}>
                <CalendarClock size={12} aria-hidden="true" />
                <span>{offerValidityNote}</span>
              </p>
            )}

            {hasUnresolvedItems && (
              <div className={styles.preliminaryAlert} role="note">
                <AlertCircle size={15} className={styles.alertIcon} aria-hidden="true" />
                <div className={styles.alertBody}>
                  <span>
                    {summary.needsApprovalCount > 0
                      ? `${formatPositionCount(summary.needsApprovalCount)} ждёт вашего согласования замены — итог обновится после решения.`
                      : `${formatPositionCount(summary.pendingCount)} в подборе и не входит в счёт — итог изменится после подбора.`}
                  </span>
                  {focusItemId !== null && (
                    <button
                      type="button"
                      className={`${styles.inlineJumpBtn} no-print`}
                      onClick={() => onJumpToItem(focusItemId)}
                    >
                      <span>Показать позицию № {focusItemId}</span>
                      <ArrowDown size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {isFinalWithUnavailable && (
              <div className={styles.finalNotice} role="note">
                <Info size={14} className={styles.alertIcon} aria-hidden="true" />
                <div className={styles.alertBody}>
                  <span>
                    {formatPositionCount(summary.unavailableCount)} отсутствует у
                    поставщиков — сумма по 9 позициям окончательная.
                  </span>
                  {focusItemId !== null && (
                    <button
                      type="button"
                      className={`${styles.inlineJumpBtnNeutral} no-print`}
                      onClick={() => onJumpToItem(focusItemId)}
                    >
                      <span>Показать позицию № {focusItemId}</span>
                      <ArrowDown size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className={styles.unknownAmount}>
            <p className={styles.unknownTitle}>Стоимость пока неизвестна</p>
            <p className={styles.unknownSub}>
              Сумма и PDF-счёт появятся после подбора товаров поставщиков.
            </p>
          </div>
        )}
      </div>

      <div className={`${styles.actions} no-print`}>
        {invoice.availability === 'available' && invoice.url && invoice.filename ? (
          <>
            <a
              href={invoice.url}
              download={invoice.filename}
              className={styles.downloadButton}
              onClick={handleDownloadClick}
            >
              <Download size={17} aria-hidden="true" />
              <span>Скачать счёт · PDF</span>
            </a>
            <a
              href={invoice.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.previewLink}
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>Открыть PDF в новой вкладке</span>
            </a>
            {downloadError && (
              <p className={styles.errorText} role="alert">
                {downloadError}
              </p>
            )}
          </>
        ) : invoice.availability === 'pending_reissue' ? (
          <div className={styles.unavailableBox}>
            <div className={styles.unavailableHead}>
              <FileText size={16} aria-hidden="true" />
              <span>PDF на 10 позиций ещё не сформирован</span>
            </div>
            <p className={styles.unavailableText}>{invoice.note}</p>
            <button
              type="button"
              className={styles.returnToInvoiceButton}
              onClick={() => onSelectScenario(DEFAULT_SCENARIO_ID)}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Вернуться к счёту DEMO-853933 (9 позиций)
            </button>
          </div>
        ) : (
          <div className={styles.unavailableBox}>
            <div className={styles.unavailableHead}>
              <FileText size={16} aria-hidden="true" />
              <span>Скачивание счёта пока недоступно</span>
            </div>
            <p className={styles.unavailableText}>{invoice.note}</p>
          </div>
        )}
      </div>

      {summary.shippingEtaGroups.length > 0 && (
        <div className={styles.shippingSummary}>
          <div className={styles.shippingHeader}>
            <Truck size={15} aria-hidden="true" />
            <span>
              {hasMultipleBatches
                ? 'График отгрузки по партиям'
                : 'Срок отгрузки подобранных позиций'}
            </span>
          </div>
          <ul className={styles.shippingList}>
            {summary.shippingEtaGroups.map((group, index) => (
              <li key={group.eta} className={styles.shippingRow}>
                <span className={styles.shippingCount}>
                  {hasMultipleBatches ? `Партия ${index + 1} · ` : ''}
                  {formatPositionCount(group.itemCount)}
                </span>
                <span className={styles.shippingEta}>
                  {formatShippingEta(group.eta)}
                </span>
              </li>
            ))}
          </ul>
          {hasMultipleBatches && (
            <p className={styles.batchHint}>
              Возможна отгрузка двумя партиями или целиком после готовности 2-й партии.
            </p>
          )}
        </div>
      )}

      {revisions.length > 0 && (
        <div className={styles.revisionsBlock}>
          <button
            type="button"
            className={`${styles.revisionsToggle} no-print`}
            aria-expanded={isRevisionsOpen}
            aria-controls={revisionsPanelId}
            onClick={() => setIsRevisionsOpen((prev) => !prev)}
          >
            <span className={styles.revisionsToggleLeft}>
              <Layers size={14} aria-hidden="true" />
              <span>Версии предложения</span>
              <span
                className={`${styles.revisionsCount} ${
                  hasMultipleRevisions ? styles.revisionsCountUpdated : ''
                } tabular-nums`}
              >
                {revisions.length}
              </span>
            </span>
            <ChevronDown
              size={15}
              className={`${styles.chevron} ${
                isRevisionsOpen ? styles.chevronOpen : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isRevisionsOpen && (
            <div id={revisionsPanelId} className={styles.revisionsTableWrap}>
              <table className={styles.revisionsTable}>
                <caption className="sr-only">История версий предложения</caption>
                <thead>
                  <tr>
                    <th scope="col">Версия</th>
                    <th scope="col">Позиции</th>
                    <th scope="col" className={styles.revColRight}>
                      Сумма
                    </th>
                    <th scope="col" className={styles.revColRight}>
                      Статус
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {revisions.map((rev) => (
                    <tr
                      key={rev.version}
                      className={
                        rev.status === 'superseded'
                          ? styles.revRowSuperseded
                          : styles.revRowActive
                      }
                    >
                      <td className="tabular-nums">
                        <strong>№&nbsp;{rev.version}</strong>
                        {rev.pdfUrl && rev.status === 'superseded' && (
                          <a
                            href={rev.pdfUrl}
                            download={rev.pdfFilename ?? undefined}
                            className={`${styles.revArchiveLink} no-print`}
                          >
                            PDF
                          </a>
                        )}
                      </td>
                      <td className="tabular-nums">
                        {rev.matchedCount}/{rev.totalCount}
                      </td>
                      <td className={`${styles.revColRight} tabular-nums`}>
                        <span>{formatRublesFromKopecks(rev.totalKopecks)}</span>
                        {rev.deltaKopecks !== undefined && rev.deltaKopecks !== 0 && (
                          <span className={styles.revDelta}>
                            +{formatRublesFromKopecks(rev.deltaKopecks)}
                          </span>
                        )}
                      </td>
                      <td className={styles.revColRight}>
                        <span
                          className={`${styles.revStatusPill} ${
                            rev.status === 'paid'
                              ? styles.revStatusPaid
                              : rev.status === 'superseded'
                                ? styles.revStatusSuperseded
                                : styles.revStatusActive
                          }`}
                        >
                          {rev.statusLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <ul className={styles.revNotesList}>
                {revisions.map((rev) => (
                  <li key={rev.version}>
                    <strong>№&nbsp;{rev.version}:</strong> {rev.changeNote}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <footer className={styles.footnote}>
        <Info size={14} className={styles.footnoteIcon} aria-hidden="true" />
        <div className={styles.footnoteText}>
          {invoice.secondaryNote && <p>{invoice.secondaryNote}</p>}
          <p className={styles.trainingDisclaimer}>
            Учебный счёт. Не предназначен для реальных платежей.
          </p>
        </div>
      </footer>
    </aside>
  );
}
