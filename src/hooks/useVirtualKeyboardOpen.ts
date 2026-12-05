import { useEffect, useState } from 'react';

// Shrinking by less than this (e.g. a mobile browser's address bar
// collapsing) isn't counted as the keyboard.
const KEYBOARD_MIN_HEIGHT_PX = 150;

function isTextField(element: Element | null): boolean {
  if (!element) return false;
  if (element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;
  return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'file', 'color'].includes(element.type);
}

// Best-effort detection of the on-screen keyboard: a text field has focus
// and the visible viewport is clearly shorter than the tallest seen in this
// orientation. Watching focus alone isn't enough: on Android, closing the
// keyboard with the back button leaves the field focused.
export function useVirtualKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    const currentHeight = () => viewport?.height ?? window.innerHeight;
    let fullHeight = currentHeight();

    function update() {
      const height = currentHeight();
      if (height > fullHeight) fullHeight = height;
      setOpen(isTextField(document.activeElement) && fullHeight - height > KEYBOARD_MIN_HEIGHT_PX);
    }

    // A rotation changes the full height; measure again (the keyboard
    // normally closes on rotation).
    function onOrientationChange() {
      setTimeout(() => {
        fullHeight = currentHeight();
        update();
      }, 300);
    }

    viewport?.addEventListener('resize', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    window.addEventListener('orientationchange', onOrientationChange);
    return () => {
      viewport?.removeEventListener('resize', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
      window.removeEventListener('orientationchange', onOrientationChange);
    };
  }, []);

  return open;
}
