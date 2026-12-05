import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeAppError } from '@/src/lib/errors';
import { type CachedMediaEntry, resolveMediaObjectUrl } from '@/src/services/media.service';

export function useMediaUrl(mediaId: string | null | undefined, autoLoad = true) {
  const [entry, setEntry] = useState<CachedMediaEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (!mediaId) return;
    setLoading(true);
    setError(null);
    try {
      const resolved = await resolveMediaObjectUrl(mediaId);
      if (mountedRef.current) {
        setEntry(resolved);
      }
    } catch (err) {
      if (mountedRef.current) {
        const appErr = normalizeAppError(err, 'media_download');
        setError(appErr.userMessage);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [mediaId]);

  useEffect(() => {
    setEntry(null);
    setError(null);
    if (autoLoad && mediaId) {
      void load();
    }
  }, [autoLoad, mediaId, load]);

  return {
    url: entry?.objectUrl ?? null,
    contentType: entry?.contentType ?? null,
    size: entry?.size ?? null,
    loading,
    error,
    reload: load,
  };
}
