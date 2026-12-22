import { useId, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  Clock3,
  History,
  Sparkles,
} from 'lucide-react';
import type { OrderScenario } from '../types/order';
import { PROCESSING_STAGES } from '../data/scenarios';
import styles from './OrderProgressCard.module.css';

interface OrderProgressCardProps {
  scenario: OrderScenario;
  onJumpToItem: (itemId: number) => void;
}

export function OrderProgressCard({
  scenario,
  onJumpToItem,
}: OrderProgressCardProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const historyPanelId = useId();
  const { summary, history, focusItemId, focusItemLabel } = scenario;

  const currentStageIndex = PROCESSING_STAGES.findIndex(
    (step) => step.id === scenario.stage,
  );

  const matchedShare =
    summary.totalCount > 0
      ? (summary.matchedCount / summary.totalCount) * 100
      : 0;
  const approvalShare =
    summary.totalCount > 0
      ? (summary.needsApprovalCount / summary.totalCount) * 100
      : 0;
  const unavailableShare =
    summary.totalCount > 0
      ? (summary.unavailableCount / summary.totalCount) * 100
      : 0;

  return (
    <section
      className={styles.card}
      aria-labelledby="order-processing-heading"
    >
      <div className={styles.topRow}>
        <span className={styles.sectionEyebrow}>Обработка заявки</span>

        <div className={styles.badgeGroup}>
          {scenario.isDemoVariant && (
            <span className={`${styles.demoTag} no-print`}>
              <Sparkles size={12} aria-hidden="true" />
              Демо-состояние
            </span>
          )}
          <span
            className={`${styles.actionBadge} ${
              scenario.actionRequired
                ? styles.actionBadgeAttention
                : styles.actionBadgeCalm
            }`}
          >
            {scenario.actionRequired ? (
              <Clock3 size={13} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={13} aria-hidden="true" />
            )}
            {scenario.actionBadgeLabel}
          </span>
        </div>
      </div>

      <h2 id="order-processing-heading" className={styles.headline}>
        {scenario.headline}
      </h2>

      <div className={styles.detailRow}>
        <p className={styles.statusDetail}>{scenario.statusDetail}</p>
        {focusItemId !== null && focusItemLabel && (
          <button
            type="button"
            className={`${styles.jumpLink} no-print`}
            onClick={() => onJumpToItem(focusItemId)}
          >
            <span>{focusItemLabel}</span>
            <ArrowDown size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className={styles.progressBlock}
        aria-label={`Прогресс подбора товаров: ${summary.matchedPercent}%`}
      >
        <div className={styles.progressMeta}>
          <span className={styles.progressCaption}>
            Подобрано{' '}
            <strong className="tabular-nums">
              {summary.matchedCount} из {summary.totalCount}
            </strong>
            {summary.needsApprovalCount > 0 && ' · 1 на согласовании'}
            {summary.unavailableCount > 0 && ' · 1 нет в наличии'}
          </span>
          <span className={`${styles.progressPercent} tabular-nums`}>
            {summary.matchedPercent}%
          </span>
        </div>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-valuenow={summary.matchedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {matchedShare > 0 && (
            <div
              className={`${styles.progressFillMatched} ${
                summary.matchedCount === summary.totalCount
                  ? styles.progressFillComplete
                  : ''
              }`}
              style={{ width: `${matchedShare}%` }}
            />
          )}
          {approvalShare > 0 && (
            <div
              className={styles.progressFillApproval}
              style={{ width: `${approvalShare}%` }}
            />
          )}
          {unavailableShare > 0 && (
            <div
              className={styles.progressFillUnavailable}
              style={{ width: `${unavailableShare}%` }}
            />
          )}
        </div>
      </div>

      <div className={styles.stepperWrap}>
        <p className={styles.stepperLabel}>Этапы обработки</p>
        <ol className={styles.stepper} aria-label="Этапы обработки заявки">
          {PROCESSING_STAGES.map((stage, index) => {
            const isCompleted = index < currentStageIndex;
            const isCurrent = index === currentStageIndex;
            const stateLabel = isCompleted
              ? 'Пройден'
              : isCurrent
                ? 'Текущий этап'
                : 'Далее';

            return (
              <li
                key={stage.id}
                aria-current={isCurrent ? 'step' : undefined}
                className={`${styles.step} ${
                  isCompleted
                    ? styles.stepCompleted
                    : isCurrent
                      ? styles.stepCurrent
                      : styles.stepUpcoming
                }`}
              >
                <div className={styles.stepTop}>
                  <span className={styles.stepIcon} aria-hidden="true">
                    {isCompleted ? (
                      <Check size={14} strokeWidth={2.5} />
                    ) : isCurrent ? (
                      <CircleDot size={15} strokeWidth={2.25} />
                    ) : (
                      <Circle size={14} strokeWidth={2} />
                    )}
                  </span>
                  <span className={styles.stepState}>{stateLabel}</span>
                </div>
                <span className={styles.stepTitle}>{stage.label}</span>
                <span className={styles.stepDesc}>{stage.description}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className={styles.guidanceBox}>
        <div className={styles.guidanceItem}>
          <span className={styles.guidanceTitle}>Что делать сейчас</span>
          <p className={styles.guidanceText}>{scenario.buyerGuidance}</p>
        </div>
        <div className={styles.nextStepRow}>
          <ArrowRight size={15} className={styles.nextStepIcon} aria-hidden="true" />
          <span>
            <strong>Что дальше:</strong> {scenario.nextStepText}
          </span>
        </div>
      </div>

      <div className={styles.historyBlock}>
        <button
          type="button"
          className={`${styles.historyToggle} no-print`}
          aria-expanded={isHistoryOpen}
          aria-controls={historyPanelId}
          onClick={() => setIsHistoryOpen((prev) => !prev)}
        >
          <span className={styles.historyToggleLeft}>
            <History size={15} aria-hidden="true" />
            <span>История обработки заявки</span>
            <span className={`${styles.historyCount} tabular-nums`}>
              {history.length}
            </span>
          </span>
          <ChevronDown
            size={15}
            className={`${styles.chevron} ${
              isHistoryOpen ? styles.chevronOpen : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {isHistoryOpen && (
          <ol
            id={historyPanelId}
            className={styles.historyList}
            aria-label="Хронология обработки заявки"
          >
            {history.map((event) => (
              <li key={event.id} className={styles.historyItem}>
                <span
                  className={`${styles.historyDot} ${
                    event.tone === 'success'
                      ? styles.dotSuccess
                      : event.tone === 'warning'
                        ? styles.dotWarning
                        : event.tone === 'info'
                          ? styles.dotInfo
                          : styles.dotNeutral
                  }`}
                  aria-hidden="true"
                />
                <div className={styles.historyBody}>
                  <div className={styles.historyMeta}>
                    <span className={styles.historyTime}>{event.timestamp}</span>
                    <span className={styles.historyActor}>{event.actor}</span>
                  </div>
                  <p className={styles.historyTitle}>{event.title}</p>
                  <p className={styles.historyDetail}>{event.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
