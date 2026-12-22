import { useId, useMemo, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ItemComment } from '../../types/order';
import { formatCommentTimestamp } from '../../utils/format';
import { isBrowserStorageAvailable } from '../../utils/commentsStorage';
import styles from '../OrderItemsSection.module.css';

interface ItemCommentBoxProps {
  itemId: number;
  comments: readonly ItemComment[];
  onAddComment: (itemId: number, text: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
}

export function ItemCommentBox({
  itemId,
  comments,
  onAddComment,
  onDeleteComment,
}: ItemCommentBoxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const canPersistLocally = useMemo(() => isBrowserStorageAvailable(), []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) {
      return;
    }
    onAddComment(itemId, cleaned);
    setDraft('');
    setIsOpen(false);
  };

  return (
    <div className={styles.commentArea}>
      {comments.length > 0 && (
        <ul
          className={styles.commentList}
          aria-label={`Комментарии к позиции № ${itemId}`}
        >
          {comments.map((comment) => (
            <li key={comment.id} className={styles.commentBubble}>
              <div className={styles.commentBubbleHeader}>
                <span className={styles.commentMeta}>
                  Ваш комментарий · {formatCommentTimestamp(comment.createdAt)}
                </span>
                <button
                  type="button"
                  className={`${styles.commentDeleteBtn} no-print`}
                  aria-label="Удалить комментарий"
                  onClick={() => onDeleteComment(itemId, comment.id)}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
              <span className={styles.commentText}>{comment.text}</span>
            </li>
          ))}
        </ul>
      )}

      {!isOpen ? (
        <button
          type="button"
          className={`${styles.commentTrigger} no-print`}
          onClick={() => setIsOpen(true)}
        >
          <MessageSquare size={12} aria-hidden="true" />
          <span>
            {comments.length > 0
              ? `Добавить комментарий (${comments.length})`
              : 'Комментарий менеджеру'}
          </span>
        </button>
      ) : (
        <form
          className={`${styles.commentForm} no-print`}
          onSubmit={handleSubmit}
        >
          <label htmlFor={inputId} className="sr-only">
            Комментарий менеджеру по позиции № {itemId}
          </label>
          <input
            id={inputId}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Уточните требования, сроки или замену…"
            maxLength={240}
            className={styles.commentInput}
            autoFocus
          />
          <div className={styles.commentFormActions}>
            <button
              type="submit"
              className={styles.commentSubmitBtn}
              disabled={draft.trim().length === 0}
            >
              <Send size={12} aria-hidden="true" />
              Отправить
            </button>
            <button
              type="button"
              className={styles.commentCancelBtn}
              onClick={() => {
                setIsOpen(false);
                setDraft('');
              }}
            >
              Отмена
            </button>
            <span className={styles.commentDemoHint}>
              {canPersistLocally
                ? 'Сохраняется в браузере и в истории'
                : 'Только на текущую сессию (localStorage отключён)'}
            </span>
          </div>
        </form>
      )}
    </div>
  );
}
