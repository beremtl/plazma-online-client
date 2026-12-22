import { useEffect, useState, type FormEvent } from 'react';
import type { ItemComment, ScenarioId } from '../../types/order';
import { formatCommentTimestamp } from '../../utils/format';
import { isBrowserStorageAvailable } from '../../utils/commentsStorage';
import { Icon } from './Icons';
import styles from '../dialogs/ModalDialog.module.css';

interface ItemCommentBoxProps {
  scenarioId: ScenarioId;
  itemId: number;
  comments: readonly ItemComment[];
  onAddComment: (itemId: number, text: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
}

export function ItemCommentBox({
  scenarioId,
  itemId,
  comments,
  onAddComment,
  onDeleteComment,
}: ItemCommentBoxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const storageAvailable = isBrowserStorageAvailable();

  // Сбрасываем черновик и состояние формы при переключении сценария или позиции
  useEffect(() => {
    setDraft('');
    setIsOpen(false);
  }, [scenarioId, itemId]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }
    onAddComment(itemId, trimmed);
    setDraft('');
    setIsOpen(false);
  };

  return (
    <div className={styles.commentSection}>
      {comments.length > 0 && (
        <ul className={styles.commentList} aria-label="Комментарии к позиции">
          {comments.map((comment) => (
            <li key={comment.id} className={styles.commentItem}>
              <div className={styles.commentHead}>
                <span>{formatCommentTimestamp(comment.createdAt)}</span>
                <button
                  type="button"
                  className={styles.commentDelete}
                  onClick={() => onDeleteComment(itemId, comment.id)}
                >
                  Удалить
                </button>
              </div>
              <p className={styles.commentText}>{comment.text}</p>
            </li>
          ))}
        </ul>
      )}

      {!isOpen ? (
        <button
          type="button"
          className={styles.commentToggle}
          onClick={() => setIsOpen(true)}
        >
          <Icon name="message" className={styles.auxIcon} />
          <span>Комментарий менеджеру</span>
        </button>
      ) : (
        <form className={styles.commentForm} onSubmit={handleSubmit}>
          <label htmlFor={`comment-input-${itemId}`} className="sr-only">
            Комментарий менеджеру по позиции № {itemId}
          </label>
          <input
            id={`comment-input-${itemId}`}
            type="text"
            className={styles.commentInput}
            placeholder="Уточните требования, сертификат или срок поставки…"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={400}
            autoFocus
          />
          <div className={styles.commentFormRow}>
            <span className={styles.commentHint}>
              {storageAvailable
                ? 'Сохраняется локально в браузере и отображается в истории'
                : 'Только на текущую сессию (localStorage отключён)'}
            </span>
            <div className={styles.commentButtons}>
              <button
                type="button"
                className={styles.commentCancel}
                onClick={() => {
                  setDraft('');
                  setIsOpen(false);
                }}
              >
                Отмена
              </button>
              <button
                type="submit"
                className={styles.commentSubmit}
                disabled={draft.trim().length === 0}
              >
                Отправить
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
