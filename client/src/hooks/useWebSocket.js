import { useEffect, useRef, useCallback, useState } from 'react';

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000]; // exponential back-off

export function useWebSocket({ sessionId, onMessage, onOpen, onClose }) {
  const wsRef    = useRef(null);
  const retryRef = useRef(0);
  const timerRef = useRef(null);
  const [status, setStatus] = useState('disconnected'); // connecting | open | disconnected

  const connect = useCallback(() => {
    if (!sessionId) return;

    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${location.host}/ws?sessionId=${encodeURIComponent(sessionId)}`;
    setStatus('connecting');
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('open');
      retryRef.current = 0;
      onOpen?.();
    };

    ws.onmessage = e => {
      try { onMessage?.(JSON.parse(e.data)); } catch {}
    };

    ws.onclose = () => {
      setStatus('disconnected');
      onClose?.();
      // Reconnect with back-off
      const delay = RECONNECT_DELAYS[Math.min(retryRef.current, RECONNECT_DELAYS.length - 1)];
      retryRef.current++;
      timerRef.current = setTimeout(connect, delay);
    };

    ws.onerror = () => ws.close();
  }, [sessionId, onMessage, onOpen, onClose]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(timerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null; // prevent reconnect on unmount
        wsRef.current.close();
      }
    };
  }, [connect]);

  const send = useCallback(msg => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  return { send, status };
}
