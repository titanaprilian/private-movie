import { useEffect, useRef, useState } from 'react';
import {
  ChunkyDialog,
  ChunkyDialogContent,
  ChunkyDialogDescription,
  ChunkyDialogHeader,
  ChunkyDialogTitle,
} from '@/components/ui/chunky-dialog';
import { cn } from '@/lib/utils';

export interface ExpandableDescriptionProps {
  /** Full description text to clamp inline and reveal in the dialog. */
  text: string;
  /** Tailwind line-clamp classes applied to the inline preview paragraph. */
  clampClassName: string;
  /** Additional classes for the inline preview paragraph. */
  textClassName?: string;
  /** Classes for the "Read more" trigger button. */
  buttonClassName?: string;
  /** Heading displayed in the full-description dialog. */
  dialogTitle: string;
  /** Optional metadata subtitle displayed under the dialog title. */
  dialogSubtitle?: string;
  textTestId?: string;
  buttonTestId?: string;
  dialogTestId?: string;
}

/** Clamps long text inline and opens a ChunkyDialog with the full text when overflowing. */
export function ExpandableDescription({
  text,
  clampClassName,
  textClassName,
  buttonClassName,
  dialogTitle,
  dialogSubtitle,
  textTestId,
  buttonTestId,
  dialogTestId,
}: ExpandableDescriptionProps) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const checkOverflow = () => {
      setIsTruncated(el.scrollHeight > el.clientHeight);
    };

    checkOverflow();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, clampClassName]);

  return (
    <>
      <p
        ref={textRef}
        data-testid={textTestId}
        className={cn(clampClassName, textClassName)}
      >
        {text}
      </p>

      {isTruncated && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-testid={buttonTestId}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            'cursor-pointer text-xs sm:text-sm font-bold underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)] focus-visible:rounded',
            buttonClassName
          )}
        >
          Read more
        </button>
      )}

      <ChunkyDialog open={open} onOpenChange={setOpen}>
        <ChunkyDialogContent data-testid={dialogTestId} className="sm:max-w-xl">
          <ChunkyDialogHeader>
            <ChunkyDialogTitle>{dialogTitle}</ChunkyDialogTitle>
            {dialogSubtitle ? (
              <ChunkyDialogDescription>
                {dialogSubtitle}
              </ChunkyDialogDescription>
            ) : (
              <ChunkyDialogDescription className="sr-only">
                Full description for {dialogTitle}
              </ChunkyDialogDescription>
            )}
          </ChunkyDialogHeader>
          <div className="max-h-[60vh] overflow-y-auto px-5 py-4 text-sm sm:text-base leading-relaxed text-[var(--ink)] whitespace-pre-line">
            {text}
          </div>
        </ChunkyDialogContent>
      </ChunkyDialog>
    </>
  );
}
