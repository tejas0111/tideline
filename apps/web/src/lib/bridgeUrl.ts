const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

interface LocationLike {
  search: string;
  hostname: string;
  protocol: string;
  host?: string;
}

/**
 * Where the signal bridge lives. By default the bridge runs on this machine
 * (ws://localhost:8787); the hosted page can reach it because browsers treat
 * localhost as trustworthy. A link may name another bridge with `?bridge=`:
 * a phone can use a bridge running on a computer, given its ws(s) URL.
 */
export function bridgeSocketUrl(loc: LocationLike, sameOriginBridge = false): string {
  const override = new URLSearchParams(loc.search).get('bridge');
  if (override) {
    let url = override.trim();
    if (url.startsWith('https://')) url = `wss://${url.slice('https://'.length)}`;
    else if (url.startsWith('http://')) url = `ws://${url.slice('http://'.length)}`;
    url = url.replace(/\/+$/, '');
    return url.endsWith('/signals') ? url : `${url}/signals`;
  }
  // The bridge itself served this page (see the tideline-bridge meta tag):
  // the socket lives on the same origin, so private tunnel cookies travel.
  if (sameOriginBridge && loc.host) {
    return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/signals`;
  }
  const local = LOCAL_HOSTS.has(loc.hostname);
  const host = local ? loc.hostname || 'localhost' : 'localhost';
  // On a local https page the bridge speaks plain ws; on the hosted https page
  // ws://localhost is allowed, so the scheme stays ws there as well.
  const proto = local && loc.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${host}:8787/signals`;
}

/** True when the bridge is on this machine (cheap local capture is fine). */
export function isLocalBridgeUrl(url: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}
