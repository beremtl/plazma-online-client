import type { HistoryEvent } from '../../types/order';
import styles from './ModalDialog.module.css';

interface HistoryDialogProps {
  events: readonly HistoryEvent[];
}

export function HistoryDialog({ events }: HistoryDialogProps) {
  return (
    <ol className={styles.timeline} aria-label="Хронология обработки заявки">
      {events.map((event) => (
        <li key={event.id}>
          <div className={styles.timelineHeader}>
            <b>{event.title}</b>
            {event.timestamp && (
              <span className={styles.timelineTime}>{event.timestamp}</span>
            )}
          </div>
          <p>{event.detail}</p>
        </li>
      ))}
    </ol>
  );
}
