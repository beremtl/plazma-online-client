import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildOrderScenarios,
  RAW_ORDER_RESULT,
} from './data/scenarios';
import type {
  AnalogDecision,
  CoreStageId,
  ExtraDemoId,
  ItemComment,
  ScenarioId,
} from './types/order';
import {
  hasConflictingQueryAndHash,
  isCoreStageId,
  readScenarioFromLocation,
  syncScenarioToBrowserUrl,
} from './utils/urlScenario';
import {
  loadCommentsFromStorage,
  mergeChronologicalHistory,
  saveCommentsToStorage,
  type CommentsByScenario,
  type TimedHistoryEvent,
} from './utils/commentsStorage';
import { OrderHeader } from './components/OrderHeader';
import { OrderProgressCard } from './components/OrderProgressCard';
import { InvoiceCard } from './components/InvoiceCard';
import { OrderItemsSection } from './components/OrderItemsSection';
import type { ItemFilter } from './components/items/itemHelpers';
import { ModalDialog } from './components/dialogs/ModalDialog';
import { PayerDialog } from './components/dialogs/PayerDialog';
import { HistoryDialog } from './components/dialogs/HistoryDialog';
import {
  getShippingDialogTitle,
  ShippingDialog,
} from './components/dialogs/ShippingDialog';
import { ApprovalConfirmDialog } from './components/dialogs/ApprovalConfirmDialog';
import {
  ProductDetailDialog,
  type ModalNavDirection,
} from './components/dialogs/ProductDetailDialog';
import styles from './App.module.css';

type ActiveDialog =
  | null
  | { kind: 'payer' }
  | { kind: 'history' }
  | { kind: 'shipping' }
  | { kind: 'approval_confirm' }
  | { kind: 'product'; itemId: number; focusMove: ModalNavDirection };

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
      ? readScenarioFromLocation(window.location.search, window.location.hash)
      : 'payment',
  );
  const [returnedToWork, setReturnedToWork] = useState(false);
  const [analogDecision, setAnalogDecision] =
    useState<AnalogDecision>('pending');
  const [decisionEvent, setDecisionEvent] = useState<TimedHistoryEvent | null>(
    null,
  );
  const [commentsByScenario, setCommentsByScenario] =
    useState<CommentsByScenario>(() => loadCommentsFromStorage());

  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ItemFilter>('all');
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);

  const asideRef = useRef<HTMLElement>(null);
  const dialogTriggerRef = useRef<HTMLElement | null>(null);

  // Очищаем конфликтующий ?scenario= при старте, если в URL явно задан #hash нового этапа
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      hasConflictingQueryAndHash(window.location.search, window.location.hash)
    ) {
      syncScenarioToBrowserUrl(activeScenarioId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveCommentsToStorage(commentsByScenario);
  }, [commentsByScenario]);

  const resetTransientUi = useCallback(() => {
    dialogTriggerRef.current = null;
    setActiveDialog(null);
    setMobileExpanded(false);
    setSearchOpen(false);
    setSearchQuery('');
    setStatusFilter('all');
  }, []);

  // Реакция на прямую смену #hash и переходы Назад/Вперёд в браузере
  useEffect(() => {
    const syncFromLocation = () => {
      const nextId = readScenarioFromLocation(
        window.location.search,
        window.location.hash,
      );
      resetTransientUi();
      setReturnedToWork(false);
      setActiveScenarioId(nextId);
      if (nextId !== 'analog_approval') {
        setAnalogDecision('pending');
        setDecisionEvent(null);
      }
      if (hasConflictingQueryAndHash(window.location.search, window.location.hash)) {
        syncScenarioToBrowserUrl(nextId);
      }
    };

    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, [resetTransientUi]);

  const scenarios = useMemo(() => {
    if (!RAW_ORDER_RESULT.ok) {
      return null;
    }
    return buildOrderScenarios(RAW_ORDER_RESULT.data, {
      analogDecision,
      returnedToWork,
      includeDecisionHistory: false,
    });
  }, [analogDecision, returnedToWork]);

  const focusActiveStageControl = useCallback((fromMobileMark: boolean) => {
    window.requestAnimationFrame(() => {
      const container = asideRef.current;
      if (!container) {
        return;
      }
      const isMobile = window.matchMedia('(max-width: 860px)').matches;
      const selector = isMobile
        ? fromMobileMark
          ? '[data-marks] [aria-current="step"]'
          : '[data-mobile-state]'
        : '[data-rail] [aria-current="step"]';
      const target = container.querySelector<HTMLElement>(selector);
      target?.focus({ preventScroll: true });
    });
  }, []);

  const selectScenario = useCallback(
    (
      nextId: ScenarioId,
      options: { isReturn?: boolean; fromMobileMark?: boolean } = {},
    ) => {
      const { isReturn = false, fromMobileMark = false } = options;
      resetTransientUi();
      setActiveScenarioId(nextId);
      setReturnedToWork(nextId === 'working' && isReturn);
      if (nextId !== 'analog_approval') {
        setAnalogDecision('pending');
        setDecisionEvent(null);
      }
      syncScenarioToBrowserUrl(nextId);
      if (isCoreStageId(nextId)) {
        focusActiveStageControl(fromMobileMark);
      }
      window.scrollTo(0, 0);
    },
    [focusActiveStageControl, resetTransientUi],
  );

  const openDialog = useCallback((nextDialog: Exclude<ActiveDialog, null>) => {
    setActiveDialog((prev) => {
      if (prev === null && document.activeElement instanceof HTMLElement) {
        dialogTriggerRef.current = document.activeElement;
      }
      return nextDialog;
    });
  }, []);

  const closeDialog = useCallback(() => {
    setActiveDialog(null);
    const trigger = dialogTriggerRef.current;
    dialogTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => {
        if (trigger.isConnected) {
          trigger.focus();
        }
      });
    }
  }, []);

  if (!RAW_ORDER_RESULT.ok || !scenarios) {
    return (
      <main className={styles.errorPage}>
        <div className={styles.errorCard} role="alert">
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
  const visibleItemIds = new Set(baseScenario.items.map((item) => item.id));

  const activeScenario = {
    ...baseScenario,
    history: mergeChronologicalHistory(
      baseScenario.history,
      currentScenarioComments,
      activeDecisionEvent,
      new Date(),
      visibleItemIds,
    ),
  };

  const handleSelectCoreStage = (
    stageId: CoreStageId,
    fromMobileMark: boolean,
  ) => {
    selectScenario(stageId, { fromMobileMark });
  };

  const handleSelectExtraDemo = (demoId: ExtraDemoId) => {
    selectScenario(demoId);
  };

  const handleOpenItem = (itemId: number) => {
    if (!visibleItemIds.has(itemId)) {
      return;
    }
    openDialog({ kind: 'product', itemId, focusMove: null });
  };

  const handleNavigateProductItem = (
    nextItemId: number,
    move: 'prev' | 'next',
  ) => {
    if (!visibleItemIds.has(nextItemId)) {
      return;
    }
    setActiveDialog({ kind: 'product', itemId: nextItemId, focusMove: move });
  };

  const handleApproveNineItems = () => {
    selectScenario('payment');
  };

  const handleReturnToWork = () => {
    selectScenario('working', { isReturn: true });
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

  const handleToggleSearch = (open: boolean) => {
    setSearchOpen(open);
    if (!open) {
      setSearchQuery('');
      setStatusFilter('all');
    }
  };

  let modalTitle = '';
  let modalContentKey: string | number = '';
  if (activeDialog?.kind === 'payer') {
    modalTitle = 'Реквизиты покупателя';
    modalContentKey = 'payer';
  } else if (activeDialog?.kind === 'history') {
    modalTitle = 'История заявки';
    modalContentKey = `history-${activeScenario.id}`;
  } else if (activeDialog?.kind === 'shipping') {
    modalTitle = getShippingDialogTitle(activeScenario);
    modalContentKey = `shipping-${activeScenario.id}`;
  } else if (activeDialog?.kind === 'approval_confirm') {
    modalTitle = 'Согласовать предложение?';
    modalContentKey = 'approval_confirm';
  } else if (activeDialog?.kind === 'product') {
    modalTitle = `Позиция № ${activeDialog.itemId}`;
    modalContentKey = `product-${activeDialog.itemId}`;
  }

  return (
    <div className={styles.page}>
      <a href="#main-content" className="skip-link no-print">
        Перейти к содержимому заявки
      </a>

      <OrderHeader
        orderNumber={activeScenario.orderNumber}
        payer={activeScenario.payer}
        onOpenPayer={() => openDialog({ kind: 'payer' })}
      />

      <div className={`wrap ${styles.layout}`}>
        <OrderProgressCard
          scenario={activeScenario}
          mobileExpanded={mobileExpanded}
          onToggleMobileSteps={() => setMobileExpanded((prev) => !prev)}
          onSelectCoreStage={handleSelectCoreStage}
          onSelectExtraDemo={handleSelectExtraDemo}
          onOpenHistory={() => openDialog({ kind: 'history' })}
          asideRef={asideRef}
        />

        <main id="main-content" className={styles.main}>
          <InvoiceCard
            scenario={activeScenario}
            onOpenItem={handleOpenItem}
            onOpenApprovalConfirm={() =>
              openDialog({ kind: 'approval_confirm' })
            }
            onReturnToWork={handleReturnToWork}
            onOpenShipping={() => openDialog({ kind: 'shipping' })}
            onAnalogDecision={handleAnalogDecision}
          />

          <OrderItemsSection
            scenario={activeScenario}
            searchOpen={searchOpen}
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            itemComments={currentScenarioComments}
            onToggleSearch={handleToggleSearch}
            onSearchQueryChange={setSearchQuery}
            onStatusFilterChange={setStatusFilter}
            onOpenShipping={() => openDialog({ kind: 'shipping' })}
            onOpenItem={handleOpenItem}
          />
        </main>
      </div>

      <ModalDialog
        open={activeDialog !== null}
        title={modalTitle}
        contentKey={modalContentKey}
        onClose={closeDialog}
      >
        {activeDialog?.kind === 'payer' && (
          <PayerDialog payer={activeScenario.payer} />
        )}

        {activeDialog?.kind === 'history' && (
          <HistoryDialog events={activeScenario.history} />
        )}

        {activeDialog?.kind === 'shipping' && (
          <ShippingDialog
            scenario={activeScenario}
            onOpenItem={handleOpenItem}
          />
        )}

        {activeDialog?.kind === 'approval_confirm' && (
          <ApprovalConfirmDialog
            scenario={activeScenario}
            onConfirm={handleApproveNineItems}
            onCancel={closeDialog}
          />
        )}

        {activeDialog?.kind === 'product' && (
          <ProductDetailDialog
            scenario={activeScenario}
            itemId={activeDialog.itemId}
            focusMove={activeDialog.focusMove}
            comments={currentScenarioComments[activeDialog.itemId] ?? []}
            onNavigateItem={handleNavigateProductItem}
            onAnalogDecision={handleAnalogDecision}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
          />
        )}
      </ModalDialog>
    </div>
  );
}

export default App;
