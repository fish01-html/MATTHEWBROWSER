// Retry only safe reads after transient transport failures, never HTTP errors
// or submitted forms. The deadline stops once headers arrive so streamed
// videos and downloads are not cut off by a whole-response timeout.
export function resilientRequest(request, { timeoutMs = 25000 } = {}) {
  return async function(remote, method, body, headers, signal) {
    const safe = ['GET', 'HEAD'].includes(String(method).toUpperCase()) && body == null;
    for (let attempt = 0; ; attempt++) {
      const aborter = new AbortController();
      const forwardAbort = () => aborter.abort(signal.reason);
      if (signal?.aborted) throw signal.reason || new DOMException('Request cancelled', 'AbortError');
      signal?.addEventListener('abort', forwardAbort, { once: true });
      let timer;
      try {
        return await Promise.race([
          request(remote, method, body, headers, aborter.signal),
          new Promise((_, reject) => { timer = setTimeout(() => {
            const error = new DOMException('The website did not respond in time.', 'TimeoutError');
            aborter.abort(error); reject(error);
          }, timeoutMs); })
        ]);
      } catch (error) {
        const transient = error?.name === 'TimeoutError' || /error code (16|18|28|52|55|56)\b|websocket.*(?:closed|disconnect)|connection (?:reset|closed)/i.test(error?.message || '');
        if (!safe || attempt >= 1 || signal?.aborted || !transient) throw error;
      } finally { clearTimeout(timer); signal?.removeEventListener('abort', forwardAbort); }
    }
  };
}
