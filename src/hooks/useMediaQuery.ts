import { useCallback, useSyncExternalStore } from 'react';

// Phones and narrow windows: bottom action bar, bottom sheets, compact header.
// Keep in sync with the `max-width: 640px` media queries in App.css.
export const MOBILE_MEDIA_QUERY = '(max-width: 640px)';

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_MEDIA_QUERY);
}
