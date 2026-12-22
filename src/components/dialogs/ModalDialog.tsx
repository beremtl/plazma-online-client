import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { Icon } from '../items/Icons';
import styles from './ModalDialog.module.css';

interface ModalDialogProps {
  open: boolean;
  title: string;
  /** Ключ содержимого для сброса прокрутки (например, id товара). */
  contentKey?: string | number;
  onClose: () => void;
  children: ReactNode;
}

export function ModalDialog({
  open,
  title,
  contentKey,
  onClose,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      dialog.scrollTop = 0;
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, contentKey]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) {
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const clickedOutside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (clickedOutside) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="modalTitle"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
    >
      {open && (
        <>
          <div className={styles.top}>
            <h2 id="modalTitle" className={styles.title}>
              {title}
            </h2>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="Закрыть"
              onClick={onClose}
            >
              <Icon name="close" className={styles.closeIcon} />
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
