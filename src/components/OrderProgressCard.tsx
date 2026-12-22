import type { RefObject } from 'react';
import type { CoreStageId, ExtraDemoId, OrderScenario } from '../types/order';
import { CORE_STAGES } from '../data/scenarios';
import { DemoSwitcher } from './DemoSwitcher';
import { Icon } from './items/Icons';
import styles from './OrderProgressCard.module.css';

interface OrderProgressCardProps {
  scenario: OrderScenario;
  mobileExpanded: boolean;
  onToggleMobileSteps: () => void;
  onSelectCoreStage: (stageId: CoreStageId, fromMobileMark: boolean) => void;
  onSelectExtraDemo: (demoId: ExtraDemoId) => void;
  onOpenHistory: () => void;
  asideRef: RefObject<HTMLElement | null>;
}

export function OrderProgressCard({
  scenario,
  mobileExpanded,
  onToggleMobileSteps,
  onSelectCoreStage,
  onSelectExtraDemo,
  onOpenHistory,
  asideRef,
}: OrderProgressCardProps) {
  const activeCoreIndex = scenario.coreStageIndex;
  const visualIndex = scenario.contextStageIndex;

  const getStepState = (index: number): 'past' | 'present' | 'future' => {
    if (activeCoreIndex === null) {
      return index < visualIndex ? 'past' : 'future';
    }
    if (index === activeCoreIndex) {
      return 'present';
    }
    return index < activeCoreIndex ? 'past' : 'future';
  };

  const mobileToggleAriaLabel =
    activeCoreIndex !== null
      ? `${scenario.stageLabel}, этап ${activeCoreIndex + 1} из ${CORE_STAGES.length}. Выбрать этап демо`
      : `${scenario.stageLabel}, доп. сценарий. Выбрать этап демо`;

  return (
    <aside
      ref={asideRef}
      className={`${styles.aside} no-print`}
      aria-label="Ход заявки"
    >
      <div className={styles.sticky}>
        <div className={styles.topRow}>
          <div className={styles.orderId}>Заявка № {scenario.orderNumber}</div>
          <button
            type="button"
            className={styles.mobileState}
            aria-expanded={mobileExpanded}
            aria-controls="steps"
            aria-label={mobileToggleAriaLabel}
            data-mobile-state="true"
            onClick={onToggleMobileSteps}
          >
            <span>{scenario.stageLabel}</span>
            <Icon name="down" className={styles.mobileChevron} />
          </button>
        </div>

        <div
          className={styles.marks}
          role="group"
          aria-label="Быстрый переход между этапами"
          data-marks="true"
        >
          {CORE_STAGES.map((stageDef) => {
            const state = getStepState(stageDef.index);
            const isCurrent = activeCoreIndex === stageDef.index;
            return (
              <button
                key={stageDef.id}
                type="button"
                className={`${styles.markBtn} ${state === 'past' ? styles.markPast : ''} ${state === 'present' ? styles.markPresent : ''}`}
                title={stageDef.label}
                aria-label={`Этап ${stageDef.index + 1} из ${CORE_STAGES.length}. ${stageDef.label}`}
                aria-current={isCurrent ? 'step' : undefined}
                data-stage-mark={stageDef.id}
                onClick={() => onSelectCoreStage(stageDef.id, true)}
              />
            );
          })}
        </div>

        <div
          id="steps"
          className={`${styles.steps} ${mobileExpanded ? styles.expanded : ''}`}
        >
          <ol className={styles.rail} aria-label="Этапы заявки" data-rail="true">
            {CORE_STAGES.map((stageDef) => {
              const state = getStepState(stageDef.index);
              const isCurrent = activeCoreIndex === stageDef.index;
              return (
                <li
                  key={stageDef.id}
                  className={`${styles.railItem} ${state === 'past' ? styles.past : ''} ${state === 'present' ? styles.present : ''}`}
                >
                  <button
                    type="button"
                    className={styles.step}
                    aria-current={isCurrent ? 'step' : undefined}
                    data-stage-step={stageDef.id}
                    onClick={() => onSelectCoreStage(stageDef.id, false)}
                  >
                    <i className={styles.dot} aria-hidden="true">
                      {state === 'past' && (
                        <Icon
                          name="check"
                          className={styles.checkIcon}
                          strokeWidth={2.6}
                        />
                      )}
                    </i>
                    <span className={styles.stepLabel}>{stageDef.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <p className={styles.help}>В демо можно выбрать любой этап</p>

          <button
            type="button"
            className={styles.historyBtn}
            aria-haspopup="dialog"
            onClick={onOpenHistory}
          >
            <Icon name="clock" className={styles.auxIcon} />
            <span>История заявки</span>
          </button>

          <DemoSwitcher
            activeScenarioId={scenario.id}
            onSelectExtraDemo={onSelectExtraDemo}
          />
        </div>
      </div>
    </aside>
  );
}
