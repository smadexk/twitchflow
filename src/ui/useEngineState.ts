import { useCallback, useEffect, useState } from 'react';
import { sendRequest, type Request, type StateSnapshot } from '@/shared/messages';
import { errorMessage } from '@/logging/logger';

export function useEngineState() {
  const [state, setState] = useState<StateSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(async (req: Request) => {
    try {
      setState(await sendRequest(req));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void send({ type: 'GET_STATE' });
    const onChange = () => void send({ type: 'GET_STATE' });
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, [send]);

  return { state, error, send };
}
