import { appUrl, boot } from './laravel';

/** The server decides expiry; the browser checks only when its current deadline is reached. */
export function watchSessionExpiry(): (() => void) | undefined {
  const login = boot?.accountUrls?.login;
  const lifetime = boot?.sessionRemainingSeconds;
  if (!login || lifetime === undefined) return;

  let deadline = Date.now() + lifetime * 1000;
  let timer = 0;
  let probe: AbortController | undefined;
  let stopped = false;

  const wake = () => {
    if (stopped || probe) return;
    window.clearTimeout(timer);
    const remaining = deadline - Date.now();
    if (remaining > 0) {
      timer = window.setTimeout(wake, remaining);
      return;
    }

    const controller = new AbortController();
    probe = controller;
    void fetch(appUrl('/api/account/session'), {
      method: 'HEAD', credentials: 'same-origin', cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    }).then(response => {
      if (stopped) return;
      const seconds = Number(response.headers.get('X-ITS-Session-Remaining'));
      if (!response.ok || !Number.isFinite(seconds) || seconds <= 0) {
        stopped = true;
        window.location.replace(login);
        return;
      }
      deadline = Date.now() + seconds * 1000;
    }).catch(() => {
      if (stopped) return;
      stopped = true;
      window.location.replace(login);
    }).finally(() => {
      probe = undefined;
      wake();
    });
  };

  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pageshow', wake);
  wake();
  return () => {
    stopped = true;
    probe?.abort();
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('pageshow', wake);
  };
}
