export type IconName =
  | 'check'
  | 'down'
  | 'right'
  | 'left'
  | 'close'
  | 'clock'
  | 'download'
  | 'search'
  | 'truck'
  | 'copy'
  | 'file'
  | 'printer'
  | 'layers'
  | 'message';

const ICON_PATHS: Record<IconName, string> = {
  check: 'M5 12l4 4L19 6',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M6 18 18 6',
  clock: 'M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  search:
    'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
  truck:
    'M2 5h12v12H9m-4 0H2V5m12 4h4l4 5v3h-2m-4 0h-2M9 17.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  copy: 'M9 9h10v11H9z M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  file: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M8 13h8 M8 17h5',
  printer:
    'M6 9V3h12v6 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v7H6z',
  layers: 'M12 3 2 8l10 5 10-5-10-5Z M2 13l10 5 10-5 M2 18l10 5 10-5',
  message:
    'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
};

interface IconProps {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}

export function Icon({ name, className, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

interface PipeIllustrationProps {
  itemId: number;
  className?: string;
}

/**
 * Схематичная иконка изделия (труба, муфта, заглушка, отвод, тройник, обратный клапан),
 * перенесённая из эталонного макета plazma-order-7.html.
 */
export function PipeIllustration({ itemId, className }: PipeIllustrationProps) {
  const isStraight = [1, 2, 6, 7, 8].includes(itemId);
  const straightStart = itemId === 7 ? 29 : itemId === 6 ? 19 : 8;

  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinejoin="round"
    >
      {isStraight ? (
        <>
          <path
            d={`M${straightStart} 24h${58 - straightStart}v16H${straightStart}Z M${straightStart + 5} 24v16 M${straightStart + 9} 24v16`}
          />
          {itemId !== 7 && <path d="M51 24v16" />}
        </>
      ) : itemId === 5 || itemId === 10 ? (
        <path d="M6 35h11L42 10l10 10-15 15h21v15H6Z M11 35v15 M15 35v15 M53 35v15 M38 14l10 10 M35 17l10 10" />
      ) : itemId === 9 ? (
        <path d="M5 26h11v-6h32v6h11v15H48v5H16v-5H5Z M16 26v15 M48 26v15 M20 15h24 M24 15v5 M40 15v5 M24 27l14 12" />
      ) : itemId === 3 ? (
        <path d="M5 35h19l22-22 11 11-27 27H5Z M10 35v16 M14 35v16 M42 17l11 11 M39 20l11 11" />
      ) : (
        <path d="M8 36h26V10h16v30q0 12-12 12H8Z M13 36v16 M17 36v16 M34 15h16 M34 19h16" />
      )}
    </svg>
  );
}
