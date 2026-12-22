import { useEffect, useState } from 'react';
import type { ExtraDemoId, ScenarioId } from '../types/order';
import { EXTRA_DEMO_META, EXTRA_DEMO_ORDER } from '../data/scenarios';
import { buildScenarioUrl, isExtraDemoId } from '../utils/urlScenario';
import { Icon } from './items/Icons';
import styles from './DemoSwitcher.module.css';

interface DemoSwitcherProps {
  activeScenarioId: ScenarioId;
  onSelectExtraDemo: (demoId: ExtraDemoId) => void;
}

export function DemoSwitcher({
  activeScenarioId,
  onSelectExtraDemo,
}: DemoSwitcherProps) {
  const isExtraActive = isExtraDemoId(activeScenarioId);
  const [expanded, setExpanded] = useState(isExtraActive);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (isExtraActive) {
      setExpanded(true);
    }
  }, [isExtraActive]);

  useEffect(() => {
    if (!copiedLink) {
      return;
    }
    const timer = window.setTimeout(() => setCopiedLink(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedLink]);

  const handleCopyLink = async () => {
    try {
      const shareUrl = buildScenarioUrl(window.location.href, activeScenarioId);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
    } catch {
      // Буфер может быть недоступен в ограниченных контекстах
    }
  };

  return (
    <div className={`${styles.root} no-print`}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls="extra-demo-list"
        onClick={() => setExpanded((prev) => !prev)}
      >
        <Icon name="layers" className={styles.icon} />
        <span>Доп. сценарии</span>
        <Icon
          name="down"
          className={`${styles.chev} ${expanded ? styles.chevOpen : ''}`}
        />
      </button>

      {expanded && (
        <div id="extra-demo-list" className={styles.panel}>
          <ul className={styles.list}>
            {EXTRA_DEMO_ORDER.map((demoId) => {
              const meta = EXTRA_DEMO_META[demoId];
              const isCurrent = activeScenarioId === demoId;
              return (
                <li key={demoId}>
                  <button
                    type="button"
                    className={`${styles.itemBtn} ${isCurrent ? styles.itemActive : ''}`}
                    aria-current={isCurrent ? 'true' : undefined}
                    onClick={() => onSelectExtraDemo(demoId)}
                  >
                    <span className={styles.itemTitle}>{meta.label}</span>
                    <span className={styles.itemHint}>{meta.hint}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            className={styles.copyLink}
            onClick={handleCopyLink}
          >
            <Icon name={copiedLink ? 'check' : 'copy'} className={styles.copyIcon} />
            <span>{copiedLink ? 'Ссылка скопирована' : 'Копировать ссылку'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
