import {useCallback, useRef, useState} from 'react';

import {AiError, AiResult} from '@/services/ai/types';

export type AiRequestStatus = 'idle' | 'loading' | 'success' | 'error';

export interface UseAiRequestState<T> {
  status: AiRequestStatus;
  loading: boolean;
  error: AiError | null;
  value: T | null;
  run: (
    request: (signal: AbortSignal) => Promise<AiResult<T>>,
  ) => Promise<AiResult<T> | undefined>;
  cancel: () => void;
  reset: () => void;
}

/**
 * Opakowuje wywołanie AI: loading, błąd, anulowanie przez AbortSignal.
 */
export function useAiRequest<T>(): UseAiRequestState<T> {
  const [status, setStatus] = useState<AiRequestStatus>('idle');
  const [error, setError] = useState<AiError | null>(null);
  const [value, setValue] = useState<T | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    requestIdRef.current += 1;
    setStatus('idle');
    setError(null);
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    requestIdRef.current += 1;
    setStatus('idle');
    setError(null);
    setValue(null);
  }, []);

  const run = useCallback(
    async (
      request: (signal: AbortSignal) => Promise<AiResult<T>>,
    ): Promise<AiResult<T> | undefined> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;

      setStatus('loading');
      setError(null);

      const result = await request(controller.signal);

      if (requestId !== requestIdRef.current || controller.signal.aborted) {
        return undefined;
      }

      if (result.ok) {
        setValue(result.value);
        setStatus('success');
        return result;
      }

      if (result.error.code === 'cancelled') {
        setStatus('idle');
        setError(null);
        return result;
      }

      setError(result.error);
      setStatus('error');
      return result;
    },
    [],
  );

  return {
    status,
    loading: status === 'loading',
    error,
    value,
    run,
    cancel,
    reset,
  };
}
