import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../../db/schema';
import { save } from '../../db/repo';
import type { Session } from '../../domain/types';

/**
 * Local, synchronous copy of a session that is persisted to IndexedDB on every change,
 * so inputs stay snappy and a reload/crash loses nothing.
 */
export function useSessionEditor(sessionId: string | undefined) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const latest = useRef<Session | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSession(undefined);
    if (!sessionId) {
      setSession(null);
      return;
    }
    db.sessions.get(sessionId).then((s) => {
      if (cancelled) return;
      latest.current = s ?? null;
      setSession(s ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const update = useCallback((fn: (s: Session) => Session) => {
    const cur = latest.current;
    if (!cur) return;
    const next = fn(cur);
    latest.current = next;
    setSession(next);
    save('sessions', next);
  }, []);

  return { session, update };
}
