import { useId, useState } from 'react';
import { Check, Link2, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { OrderScenario, ScenarioId } from '../types/order';
import { DEFAULT_SCENARIO_ID, SCENARIO_ORDER } from '../data/scenarios';
import { buildScenarioUrl } from '../utils/urlScenario';
import styles from './DemoSwitcher.module.css';

interface DemoSwitcherProps {
  activeScenarioId: ScenarioId;
  scenarios: Record<ScenarioId, OrderScenario>;
  onSelectScenario: (id: ScenarioId) => void;
}

export function DemoSwitcher({
  activeScenarioId,
  scenarios,
  onSelectScenario,
}: DemoSwitcherProps) {
  const [linkCopied, setLinkCopied] = useState(false);
  const selectId = useId();
  const isDefault = activeScenarioId === DEFAULT_SCENARIO_ID;
  const activeScenario = scenarios[activeScenarioId];

  const coreScenarios = SCENARIO_ORDER.filter(
    (id) => scenarios[id].group === 'core',
  );
  const extendedScenarios = SCENARIO_ORDER.filter(
    (id) => scenarios[id].group === 'b2b_extended',
  );

  const handleCopyLink = async () => {
    try {
      const url = buildScenarioUrl(window.location.href, activeScenarioId);
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Clipboard API может быть недоступен в ограниченных контекстах
    }
  };

  return (
    <aside
      className={`${styles.bar} no-print`}
      aria-label="Переключатель демонстрационных состояний заявки"
    >
      <div className={styles.inner}>
        <div className={styles.leftGroup}>
          <label htmlFor={selectId} className={styles.badge}>
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>Демо-сценарий</span>
          </label>

          <div className={styles.selectWrap}>
            <select
              id={selectId}
              className={styles.select}
              value={activeScenarioId}
              onChange={(event) =>
                onSelectScenario(event.target.value as ScenarioId)
              }
            >
              <optgroup label="Основные этапы обработки">
                {coreScenarios.map((id) => (
                  <option key={id} value={id}>
                    {scenarios[id].shortLabel}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Дополнительные B2B-сценарии">
                {extendedScenarios.map((id) => (
                  <option key={id} value={id}>
                    {scenarios[id].shortLabel}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <span className={styles.hint}>{activeScenario.switcherHint}</span>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleCopyLink}
            title="Скопировать прямую ссылку на текущий сценарий"
          >
            {linkCopied ? (
              <>
                <Check size={13} aria-hidden="true" />
                <span>Ссылка скопирована</span>
              </>
            ) : (
              <>
                <Link2 size={13} aria-hidden="true" />
                <span className={styles.actionLabelDesktop}>Ссылка на сценарий</span>
              </>
            )}
          </button>

          {!isDefault && (
            <button
              type="button"
              className={styles.resetButton}
              onClick={() => onSelectScenario(DEFAULT_SCENARIO_ID)}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>К 9/10</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
