import { describe, expect, it } from 'vitest';
import { bridgeSocketUrl, isLocalBridgeUrl } from './bridgeUrl';

const loc = (over: Partial<{ search: string; hostname: string; protocol: string }> = {}) => ({
  search: '',
  hostname: 'localhost',
  protocol: 'http:',
  ...over,
});

describe('bridge url resolution', () => {
  it('uses port 8787 on the page host when the page is local', () => {
    expect(bridgeSocketUrl(loc())).toBe('ws://localhost:8787/signals');
    expect(bridgeSocketUrl(loc({ protocol: 'https:' }))).toBe('wss://localhost:8787/signals');
    expect(bridgeSocketUrl(loc({ hostname: '127.0.0.1' }))).toBe('ws://127.0.0.1:8787/signals');
  });

  it('reaches a local bridge from a hosted page', () => {
    expect(bridgeSocketUrl(loc({ hostname: 'tejas0111.github.io', protocol: 'https:' }))).toBe(
      'ws://localhost:8787/signals',
    );
  });

  it('honours a ?bridge= override and normalises http(s) to ws(s)', () => {
    expect(bridgeSocketUrl(loc({ search: '?bridge=https://abc.instabox.tech' }))).toBe(
      'wss://abc.instabox.tech/signals',
    );
    expect(bridgeSocketUrl(loc({ search: '?bridge=wss://abc.instabox.tech/' }))).toBe(
      'wss://abc.instabox.tech/signals',
    );
    expect(bridgeSocketUrl(loc({ search: '?bridge=ws://192.168.1.5:8787/signals' }))).toBe(
      'ws://192.168.1.5:8787/signals',
    );
  });

  it('uses the same origin when the bridge served the page itself', () => {
    expect(
      bridgeSocketUrl(
        { search: '', hostname: '8787-abc.instabox.tech', host: '8787-abc.instabox.tech', protocol: 'https:' },
        true,
      ),
    ).toBe('wss://8787-abc.instabox.tech/signals');
    expect(bridgeSocketUrl({ ...loc(), host: 'localhost:8787' }, true)).toBe('ws://localhost:8787/signals');
  });

  it('knows which bridges are on this machine', () => {
    expect(isLocalBridgeUrl('ws://localhost:8787/signals')).toBe(true);
    expect(isLocalBridgeUrl('ws://127.0.0.1:8787/signals')).toBe(true);
    expect(isLocalBridgeUrl('wss://abc.instabox.tech/signals')).toBe(false);
  });
});
