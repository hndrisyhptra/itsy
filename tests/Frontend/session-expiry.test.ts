import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';

test('workspace checks its session only at the deadline and redirects after expiry', async (t) => {
  let now = 0;
  let wake: (() => void) | undefined;
  let delay = 0;
  let redirectedTo: string | undefined;
  let requests = 0;
  const login = '/itsy/login';
  const window = Object.assign(new EventTarget(), {
    __AREA3__: { basePath: '/itsy', sessionRemainingSeconds: 28800, accountUrls: { login } },
    setTimeout(callback: () => void, milliseconds: number) {
      wake = callback;
      delay = milliseconds;
      return 1;
    },
    clearTimeout() { wake = undefined; },
    location: { replace(url: string) { redirectedTo = url; } },
  });
  const document = new EventTarget();
  Object.defineProperty(globalThis, 'window', { value: window, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true });
  let stop: (() => void) | undefined;
  t.after(() => {
    stop?.();
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
  });
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, '/itsy/api/account/session');
    assert.equal(options.method, 'HEAD');
    return ++requests === 1
      ? new Response(null, { status: 204, headers: { 'X-ITS-Session-Remaining': '60' } })
      : new Response(null, { status: 401 });
  });

  const { watchSessionExpiry } = await import('../../resources/js/area3/session-expiry');
  stop = watchSessionExpiry();
  assert.equal(delay, 28800000);
  assert.equal(requests, 0);

  now += delay;
  wake?.();
  await setImmediate();
  assert.equal(requests, 1);
  assert.equal(delay, 60000);
  assert.equal(redirectedTo, undefined);

  now += delay;
  document.dispatchEvent(new Event('visibilitychange'));
  await setImmediate();
  assert.equal(requests, 2);
  assert.equal(redirectedTo, login);
});
