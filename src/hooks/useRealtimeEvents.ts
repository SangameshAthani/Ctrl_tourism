import { useEffect, useRef } from 'react';

export function useRealtimeEvents(eventNames: string[], onEvent: (eventType: string) => void) {
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;
  const eventKey = eventNames.join('|');

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource('/api/events');
    let timer: ReturnType<typeof setTimeout> | null = null;

    const trigger = (name: string) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        callbackRef.current(name);
      }, 180);
    };

    const names = eventKey.split('|').filter(Boolean);
    for (const name of names) {
      source.addEventListener(name, () => trigger(name));
    }

    return () => {
      if (timer) clearTimeout(timer);
      source.close();
    };
  }, [eventKey]);
}
