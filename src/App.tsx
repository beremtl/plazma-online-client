import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  buildOrderScenarios,
  RAW_ORDER_RESULT,
} from './data/scenarios';
import type {
  AnalogDecision,
  ItemComment,
  ScenarioId,
} from './types/order';
import {
  readScenarioFromSearch,
  syncScenarioToBrowserUrl,
} from './utils/urlScenario';
import {
  loadCommentsFromStorage,
  mergeChronologicalHistory,
  saveCommentsToStorage,
  type CommentsByScenario,
  type TimedHistoryEvent,
} from './utils/commentsStorage';
import { DemoSwitcher } from './components/DemoSwitcher';
import { OrderHeader } from './components/OrderHeader';
import { OrderProgressCard } from './components/OrderProgressCard';
import { InvoiceCard } from './components/InvoiceCard';
import {
  OrderItemsSection,
  type JumpRequest,
} from './components/OrderItemsSection';
import styles from './App.module.css';

function formatCurrentTime(): string {
  const now = new Date();
  return `Сегодня, ${now.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function App() {
  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId>(() =>
    typeof window !== 'undefined'
      ? readScenarioFromSearch(window.location.search)
      : 'partial_unpaid',
  );
  const [analogDecision, setAnalogDecision] = useState<AnalogDecision>('pending');
  const [decisionEvent, setDecisionEvent] = useState<TimedHistoryEvent | null>(
    null,
  );
  const [commentsByScenario, setCommentsByScenario] =
    useState<CommentsByScenario>(() => loadCommentsFromStorage());
  const [jumpRequest, setJumpRequest] = useState<JumpRequest | null>(null);

  useEffect(() => {
    syncScenarioToBrowserUrl(activeScenarioId);
  }, [activeScenarioId]);

  useEffect(() => {
    saveCommentsToStorage(commentsByScenario);
  }, [commentsByScenario]);

  useEffect(() => {
    const handlePopState = () => {
      setActiveScenarioId(readScenarioFromSearch(window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const scenarios = useMemo(() => {
    if (!RAW_ORDER_RESULT.ok) {
      return null;
    }
    return buildOrderScenarios(RAW_ORDER_RESULT.data, {
      analogDecision,
      includeDecisionHistory: false,
    });
  }, [analogDecision]);

  if (!RAW_ORDER_RESULT.ok || !scenarios) {
    return (
      <main className={styles.errorPage}>
        <div className={styles.errorCard} role="alert">
          <AlertTriangle size={24} aria-hidden="true" />
          <h1>Не удалось загрузить данные заявки</h1>
          <p>
            Обнаружена ошибка проверки структуры данных. Пожалуйста, обновите
            страницу или обратитесь к менеджеру.
          </p>
          {!RAW_ORDER_RESULT.ok && (
            <p className={styles.errorDetail}>{RAW_ORDER_RESULT.error}</p>
          )}
        </div>
      </main>
    );
  }

  const baseScenario = scenarios[activeScenarioId];
  const currentScenarioComments = commentsByScenario[activeScenarioId] ?? {};
  const activeDecisionEvent =
    activeScenarioId === 'analog_approval' ? decisionEvent : null;

  const activeScenario = {
    ...baseScenario,
    history: mergeChronologicalHistory(
      baseScenario.history,
      currentScenarioComments,
      activeDecisionEvent,
    ),
  };

  const handleSelectScenario = (nextId: ScenarioId) => {
    setActiveScenarioId(nextId);
    if (nextId !== 'analog_approval') {
      setAnalogDecision('pending');
      setDecisionEvent(null);
    }
  };

  const handleAnalogDecision = (nextDecision: AnalogDecision) => {
    setAnalogDecision(nextDecision);

    if (nextDecision === 'pending') {
      setDecisionEvent(null);
      return;
    }

    const createdAt = Date.now();
    const timestamp = formatCurrentTime();
    setDecisionEvent({
      createdAt,
      event:
        nextDecision === 'approved'
          ? {
              id: `ev-analog-approved-${createdAt}`,
              timestamp,
              title: 'Покупатель согласовал замену',
              detail:
                'Позиция № 10 включена в итоговый состав (10 из 10, 138 266 ₽).',
              actor: 'Покупатель',
              tone: 'success',
            }
          : {
              id: `ev-analog-rejected-${createdAt}`,
              timestamp,
              title: 'Покупатель отклонил замену',
              detail: 'Позиция № 10 возвращена менеджеру на повторный подбор.',
              actor: 'Покупатель',
              tone: 'info',
            },
    });
  };

  const handleJumpToItem = (itemId: number) => {
    setJumpRequest({ itemId, nonce: Date.now() });
  };

  const handleAddComment = (itemId: number, text: string) => {
    const createdAt = Date.now();
    const newComment: ItemComment = {
      id: `comment-${activeScenarioId}-${itemId}-${createdAt}`,
      itemId,
      text,
      createdAt,
    };

    setCommentsByScenario((prev) => {
      const scenarioMap = prev[activeScenarioId] ?? {};
      const itemList = scenarioMap[itemId] ?? [];
      return {
        ...prev,
        [activeScenarioId]: {
          ...scenarioMap,
          [itemId]: [...itemList, newComment],
        },
      };
    });
  };

  const handleDeleteComment = (itemId: number, commentId: string) => {
    setCommentsByScenario((prev) => {
      const scenarioMap = prev[activeScenarioId];
      if (!scenarioMap) {
        return prev;
      }
      const nextList = (scenarioMap[itemId] ?? []).filter(
        (c) => c.id !== commentId,
      );
      const nextScenarioMap = { ...scenarioMap };
      if (nextList.length === 0) {
        delete nextScenarioMap[itemId];
      } else {
        nextScenarioMap[itemId] = nextList;
      }
      return {
        ...prev,
        [activeScenarioId]: nextScenarioMap,
      };
    });
  };

  return (
    <div className={styles.page}>
      <a href="#main-content" className="skip-link no-print">
        Перейти к содержимому заявки
      </a>

      <DemoSwitcher
        activeScenarioId={activeScenarioId}
        scenarios={scenarios}
        onSelectScenario={handleSelectScenario}
      />

      <OrderHeader scenario={activeScenario} />

      <main id="main-content" className={styles.main}>
        <div className={styles.container}>
          <div className={styles.overviewGrid}>
            <div className={styles.progressSlot}>
              <OrderProgressCard
                scenario={activeScenario}
                onJumpToItem={handleJumpToItem}
              />
            </div>
            <div className={styles.invoiceSlot}>
              <InvoiceCard
                scenario={activeScenario}
                onSelectScenario={handleSelectScenario}
                onJumpToItem={handleJumpToItem}
              />
            </div>
          </div>

          <OrderItemsSection
            scenario={activeScenario}
            jumpRequest={jumpRequest}
            itemComments={currentScenarioComments}
            onAnalogDecision={handleAnalogDecision}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
          />
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>
            Плазма Онлайн · Прототип кабинета покупателя (Заявка №&nbsp;
            {activeScenario.orderNumber})
          </span>
          <span>
            Все реквизиты и документы учебные; счёт не предназначен для оплаты.
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
