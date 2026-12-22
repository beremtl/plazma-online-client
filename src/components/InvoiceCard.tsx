import type { AnalogDecision, OrderScenario } from '../types/order';
import { isAnalogApprovalItem } from '../utils/orderCalculations';
import { formatPositionCount, formatRublesFromKopecks } from '../utils/format';
import { Icon } from './items/Icons';
import styles from './InvoiceCard.module.css';

interface InvoiceCardProps {
  scenario: OrderScenario;
  onOpenItem: (itemId: number) => void;
  onOpenApprovalConfirm: () => void;
  onReturnToWork: () => void;
  onOpenShipping: () => void;
  onAnalogDecision: (decision: AnalogDecision) => void;
}

export function InvoiceCard({
  scenario,
  onOpenItem,
  onOpenApprovalConfirm,
  onReturnToWork,
  onOpenShipping,
  onAnalogDecision,
}: InvoiceCardProps) {
  const {
    id,
    eyebrow,
    headline,
    lead,
    showPrices,
    billStatusLabel,
    summary,
    invoice,
    pdfNote,
    billSubline,
    revisions,
  } = scenario;

  const pdfHref = invoice.url ?? '#';
  const pdfFilename = invoice.filename ?? 'invoice-demo.pdf';
  const analogProposalItem =
    id === 'analog_approval'
      ? scenario.items.find(isAnalogApprovalItem) ?? null
      : null;

  const isAnalogDecided =
    id === 'analog_approval' && analogProposalItem === null;

  const showRevisions =
    scenario.kind === 'extra_demo' && revisions.length > 1;

  const renderPdfLink = (variant: 'primary' | 'aux', label = 'Скачать счёт · PDF') => (
    <a
      className={variant === 'primary' ? styles.btn : styles.auxLink}
      href={pdfHref}
      download={pdfFilename}
    >
      <Icon name="download" className={styles.btnIcon} />
      <span>{label}</span>
    </a>
  );

  return (
    <section id="summary" aria-live="polite" className={styles.section}>
      {eyebrow && <div className={styles.eyebrow}>{eyebrow}</div>}

      <h1 className={styles.h1}>{headline}</h1>

      <p className={styles.lead}>
        {lead.before}
        {lead.linkText && lead.linkItemId !== undefined && (
          <button
            type="button"
            className={styles.inlineLink}
            onClick={() => onOpenItem(lead.linkItemId!)}
          >
            {lead.linkText}
          </button>
        )}
        {lead.after ?? ''}
      </p>

      {!showPrices ? (
        <div className={styles.empty}>Счёт появится на этапе согласования.</div>
      ) : (
        <>
          <div className={styles.bill}>
            <div className={styles.summary}>
              <div className={styles.sumLabel}>{billStatusLabel}</div>
              <div className={styles.total}>
                {formatRublesFromKopecks(summary.totalKopecks)}
              </div>
            </div>

            <div className={`${styles.actions} no-print`}>
              {id === 'approval' && (
                <>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={onOpenApprovalConfirm}
                  >
                    Согласовать {formatPositionCount(summary.matchedCount)}
                  </button>
                  <button
                    type="button"
                    className={styles.auxBtn}
                    onClick={onReturnToWork}
                  >
                    Вернуть в работу
                  </button>
                </>
              )}

              {(id === 'payment' ||
                id === 'item_unavailable' ||
                (id === 'analog_approval' &&
                  invoice.availability === 'available')) && (
                <>
                  {renderPdfLink('primary')}
                  {pdfNote && <span className={styles.note}>{pdfNote}</span>}
                </>
              )}

              {(id === 'paid' || id === 'delivery') && (
                <>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={onOpenShipping}
                  >
                    {id === 'paid' ? 'Сроки отгрузки' : 'Состав доставки'}
                  </button>
                  {renderPdfLink('aux')}
                </>
              )}

              {id === 'delivered' && (
                <>
                  {renderPdfLink('primary')}
                  {pdfNote && <span className={styles.note}>{pdfNote}</span>}
                </>
              )}

              {invoice.availability === 'pending_reissue' && (
                <>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={onOpenShipping}
                  >
                    Сроки отгрузки
                  </button>
                  <span className={styles.note}>Новый счёт формируется</span>
                </>
              )}
            </div>
          </div>

          {id === 'approval' && invoice.availability === 'available' && (
            <div className={`${styles.approvalDoc} no-print`}>
              {renderPdfLink('aux')}
              {pdfNote && <span className={styles.note}>{pdfNote}</span>}
            </div>
          )}

          {billSubline && <p className={styles.subline}>{billSubline}</p>}

          {/* Контекстный блок доп. сценария V1: согласование аналога по позиции № 10 */}
          {analogProposalItem && (
            <div className={`${styles.analogCard} no-print`}>
              <div className={styles.analogTop}>
                <strong>Аналог по позиции № 10 · +6 480 ₽</strong>
                <span className={styles.analogMeta}>
                  {analogProposalItem.supplierName} ({analogProposalItem.supplierSku})
                </span>
              </div>
              <dl className={styles.diffList}>
                {analogProposalItem.analogDiffs.map((diff) => (
                  <div key={diff.label} className={styles.diffRow}>
                    <dt>{diff.label}</dt>
                    <dd>
                      <span>Запрос: {diff.requested}</span>
                      <strong>Предлагаем: {diff.offered}</strong>
                    </dd>
                  </div>
                ))}
              </dl>
              <div className={styles.analogButtons}>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => onAnalogDecision('approved')}
                >
                  Согласовать замену
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => onAnalogDecision('rejected')}
                >
                  Отклонить
                </button>
              </div>
            </div>
          )}

          {isAnalogDecided && (
            <div className={`${styles.analogResetRow} no-print`}>
              <button
                type="button"
                className={styles.auxBtnInline}
                onClick={() => onAnalogDecision('pending')}
              >
                Изменить решение
              </button>
            </div>
          )}

          {/* Контекстный блок доп. сценариев V1: история версий предложения и архивный PDF */}
          {showRevisions && (
            <div className={styles.revisionsBox}>
              <div className={styles.revisionsHeading}>Версии предложения</div>
              <div className={styles.revisionsList}>
                {revisions.map((rev) => (
                  <div key={rev.version} className={styles.revisionRow}>
                    <div className={styles.revisionMain}>
                      <span className={styles.revisionVersion}>
                        № {rev.version}
                      </span>
                      <span className={styles.revisionCount}>
                        {rev.matchedCount}/{rev.totalCount}
                      </span>
                      <strong className={styles.revisionSum}>
                        {formatRublesFromKopecks(rev.totalKopecks)}
                      </strong>
                      {rev.deltaKopecks !== undefined && rev.deltaKopecks > 0 && (
                        <span className={styles.revisionDelta}>
                          +{formatRublesFromKopecks(rev.deltaKopecks)}
                        </span>
                      )}
                      <span
                        className={`${styles.revisionStatus} ${
                          rev.status === 'active'
                            ? styles.revisionActive
                            : styles.revisionSuperseded
                        }`}
                      >
                        {rev.statusLabel}
                      </span>
                    </div>
                    <div className={styles.revisionSub}>
                      <span>{rev.changeNote}</span>
                      {rev.status === 'superseded' && rev.pdfUrl && (
                        <a
                          href={rev.pdfUrl}
                          download={rev.pdfFilename ?? 'invoice-demo.pdf'}
                          className={`${styles.archiveLink} no-print`}
                        >
                          <Icon name="download" className={styles.archiveIcon} />
                          <span>
                            Архивный PDF {rev.invoiceNumber ?? 'DEMO-853933'}
                          </span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
