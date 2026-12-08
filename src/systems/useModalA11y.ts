import { useEffect, useId, useRef } from 'react';
import type React from 'react';

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden',
  );
}

export interface UseModalA11yOptions {
  isOpen?: boolean;
  onClose: () => void;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  initialFocus?: 'container' | 'first';
  handleEscape?: boolean;
}

/**
 * Shared accessibility hook for modal dialogs:
 * - Generates a stable `titleId` for `aria-labelledby`
 * - Captures and restores previous focus on close
 * - Moves initial focus inside the dialog
 * - Traps Tab / Shift+Tab within the top-most dialog
 * - Handles Escape to close (when this dialog is top-most)
 */
export function useModalA11y({
  isOpen = true,
  onClose,
  initialFocusRef,
  initialFocus = 'container',
  handleEscape = true,
}: UseModalA11yOptions) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Move focus inside the dialog so keyboard navigation starts inside the modal
    const target = initialFocusRef?.current;
    if (target && target.isConnected) {
      target.focus({ preventScroll: true });
    } else if (initialFocus === 'first') {
      const focusables = getFocusableElements(dialog);
      (focusables[0] ?? dialog).focus({ preventScroll: true });
    } else {
      dialog.focus({ preventScroll: true });
    }

    const isTopMostDialog = () => {
      const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
      return dialogs.length === 0 || dialogs[dialogs.length - 1] === dialog;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopMostDialog()) return;

      if (handleEscape && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusableElements(dialog);
        if (focusables.length === 0) {
          e.preventDefault();
          dialog.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        if (!active || !dialog.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus({ preventScroll: true });
          return;
        }

        if (e.shiftKey && (active === first || active === dialog)) {
          e.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen, initialFocusRef, initialFocus, handleEscape]);

  return { dialogRef, titleId };
}
