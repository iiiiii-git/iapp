import { useEffect, useRef, DependencyList } from 'react';
import { shortcutManager } from '../services/shortcuts';

export function useShortcut(
  commandId: string,
  callback: () => void,
  _deps: DependencyList = []
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const handler = () => {
      if (callbackRef.current) {
        callbackRef.current();
      }
    };
    const unsubscribe = shortcutManager.subscribe(commandId, handler);
    return unsubscribe;
  }, [commandId]);
}
