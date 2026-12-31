import type { Artifact } from './schema.js'

/** An artifact of the kind `app`: a page with scripts of its own. */
export type AppArtifact = Extract<Artifact, { kind: 'app' }>

/** Marks the messages between an app and the page around it. */
export const APP_CHANNEL = 'loopzero-app'

/**
 * What an app may do. It has no origin, so it reads nothing of the page around it, and it can fetch
 * and load nothing. Its script and style are its own text.
 */
export const APP_POLICY = [
  'sandbox allow-scripts allow-forms allow-modals',
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  'media-src data: blob:',
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
].join('; ')

/**
 * Gives the app `app.load()` and `app.save(value)`, and tells the page around it when it fails. It
 * takes WebRTC away, which no policy that browsers follow covers.
 */
const BRIDGE = `(() => {
  delete window.RTCPeerConnection;
  delete window.webkitRTCPeerConnection;
  const channel = ${JSON.stringify(APP_CHANNEL)};
  const waiting = new Map();
  let count = 0;
  const post = (message) => parent.postMessage({ channel, ...message }, '*');
  const ask = (type, value) => new Promise((resolve, reject) => {
    const id = ++count;
    waiting.set(id, { resolve, reject });
    post({ type, id, value });
  });
  addEventListener('message', ({ source, data }) => {
    if (source !== parent || data === null || typeof data !== 'object' || data.channel !== channel) return;
    const one = waiting.get(data.id);
    if (one === undefined) return;
    waiting.delete(data.id);
    if (typeof data.error === 'string') one.reject(new Error(data.error));
    else one.resolve(data.value);
  });
  Object.defineProperty(window, 'app', {
    value: Object.freeze({ load: () => ask('load'), save: (value) => ask('save', value) }),
  });
  const failed = (reason) => post({ type: 'error', value: String(reason).slice(0, 2000) });
  addEventListener('error', (event) => failed(event.lineno ? event.message + ' (line ' + event.lineno + ')' : event.message));
  addEventListener('unhandledrejection', (event) => failed(event.reason));
})();`

/**
 * The page of an app, for a route of yours to return. `AppFrame` shows that route. The isolation is
 * in the headers, so serve the app from here and nowhere else.
 */
export function createAppResponse(artifact: AppArtifact): Response {
  // On one line, so that the line in an error is a line of the app.
  const bridge = `<script>${BRIDGE.replace(/\n\s*/g, ' ')}</script>`
  return new Response(`<!doctype html><meta charset="utf-8">${bridge}${artifact.html}`, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': APP_POLICY,
      'x-content-type-options': 'nosniff',
      'x-dns-prefetch-control': 'off',
      'referrer-policy': 'no-referrer',
      'cache-control': 'private, no-store',
    },
  })
}
