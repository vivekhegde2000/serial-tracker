import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { MOBILE_MEDIA_QUERY } from '../hooks/useMediaQuery';
import { CloseIcon } from './icons';

// ---------------------------------------------------------------------------
// Shared bookkeeping for every open dialog (they can nest, e.g. the barcode
// scanner on top of the Add items form).
//
// Back button: while any dialog is open there is exactly one extra browser-
// history entry, so Android's back button / gesture (and the browser Back
// button) closes the top dialog instead of leaving the app. The entry is
// reconciled in a microtask after each open/close, i.e. after React has
// finished the whole update: switching straight from one dialog to another
// (View -> Edit) therefore never touches history, and history.back() and
// pushState are never queued against each other.
//
// Escape closes only the top dialog, not every open one.
// ---------------------------------------------------------------------------

interface OpenDialog {
  close: () => void;
}

const openDialogs: OpenDialog[] = [];
let hasHistoryEntry = false;
let popsToIgnore = 0;
let syncScheduled = false;
let listenersAttached = false;
let scrollLocks = 0;
let bodyOverflowBeforeLock = '';
// After a back press, if the dialog declined to close (e.g. it asked
// "Discard changes?"), the entry is restored by this delayed re-check.
const DECLINED_CLOSE_RECHECK_MS = 100;

function topDialog(): OpenDialog | undefined {
  return openDialogs[openDialogs.length - 1];
}

// Makes history match the dialogs: one entry while any is open, none when
// all are closed. Idempotent, so it's safe to run as often as needed.
function syncHistoryEntry() {
  syncScheduled = false;
  if (openDialogs.length > 0 && !hasHistoryEntry) {
    window.history.pushState({ itemSerialTrackerDialog: true }, '');
    hasHistoryEntry = true;
  } else if (openDialogs.length === 0 && hasHistoryEntry) {
    hasHistoryEntry = false;
    popsToIgnore++;
    window.history.back();
  }
}

function scheduleHistorySync() {
  if (syncScheduled) return;
  syncScheduled = true;
  queueMicrotask(syncHistoryEntry);
}

function handlePopState() {
  if (popsToIgnore > 0) {
    popsToIgnore--;
    return;
  }
  if (!hasHistoryEntry) return;
  // The back press used up the entry; close the top dialog.
  hasHistoryEntry = false;
  topDialog()?.close();
  setTimeout(syncHistoryEntry, DECLINED_CLOSE_RECHECK_MS);
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const top = topDialog();
  if (!top) return;
  event.preventDefault();
  top.close();
}

function attachListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  window.addEventListener('popstate', handlePopState);
  document.addEventListener('keydown', handleKeyDown);
}

// Stops the page behind an open dialog from scrolling.
function lockScroll() {
  if (scrollLocks++ === 0) {
    bodyOverflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
}

function unlockScroll() {
  if (--scrollLocks === 0) document.body.style.overflow = bodyOverflowBeforeLock;
}

// How far a sheet must be dragged before it starts following the finger,
// so a tap on the header's close button isn't mistaken for a drag.
const DRAG_START_PX = 6;
// Released past this (or a quarter of the sheet's height, if smaller), the
// sheet closes; otherwise it springs back.
const DRAG_CLOSE_PX = 120;

interface DialogProps {
  title: string;
  /**
   * Called for every close request: close button, backdrop tap, Escape,
   * back button, or swiping the sheet down. A dialog may decline (e.g. to
   * ask "Discard changes?") by simply not unmounting.
   */
  onClose: () => void;
  children: ReactNode;
  /** Action buttons, kept visible at the bottom of the dialog while the body scrolls. */
  footer?: ReactNode;
  wide?: boolean;
}

// A centered modal on wide screens; on phones, a bottom sheet (see App.css)
// that can be swiped down from its header, with its footer buttons in thumb
// reach.
export function Dialog({ title, onClose, children, footer, wide }: DialogProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const dragRef = useRef<{ pointerId: number; startY: number; dy: number; dragging: boolean } | null>(null);

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    attachListeners();
    const entry: OpenDialog = { close: () => onCloseRef.current() };
    openDialogs.push(entry);
    scheduleHistorySync();
    lockScroll();

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sheet = sheetRef.current;
    // Move focus into the dialog unless a field inside already took it (autoFocus).
    if (sheet && !sheet.contains(document.activeElement)) sheet.focus({ preventScroll: true });

    return () => {
      const index = openDialogs.indexOf(entry);
      if (index !== -1) openDialogs.splice(index, 1);
      scheduleHistorySync();
      unlockScroll();
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  function requestClose() {
    onCloseRef.current();
  }

  function onDragStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (!window.matchMedia(MOBILE_MEDIA_QUERY).matches) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, startY: event.clientY, dy: 0, dragging: false };
  }

  function onDragMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const sheet = sheetRef.current;
    if (!drag || !sheet || event.pointerId !== drag.pointerId) return;
    drag.dy = Math.max(0, event.clientY - drag.startY);
    if (!drag.dragging) {
      if (drag.dy < DRAG_START_PX) return;
      drag.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      sheet.style.transition = 'none';
    }
    sheet.style.transform = `translateY(${drag.dy}px)`;
  }

  function onDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const sheet = sheetRef.current;
    dragRef.current = null;
    if (!drag || !drag.dragging || !sheet) return;
    const threshold = Math.min(DRAG_CLOSE_PX, sheet.offsetHeight * 0.25);
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (event.type === 'pointerup' && drag.dy > threshold) requestClose();
  }

  return (
    <div
      className="dialog-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={sheetRef}
        className={wide ? 'dialog dialog-wide' : 'dialog'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div
          className="dialog-grab"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <div className="dialog-handle" aria-hidden="true" />
          <div className="dialog-header">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-button" onClick={requestClose} aria-label="Close">
              <CloseIcon />
            </button>
          </div>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-footer">{footer}</div>}
      </div>
    </div>
  );
}
