import { useEffect, useState } from 'react';

/** Hash routing keeps every link working on static hosting (and GitHub Pages). */
export function useHashRoute(): string {
  const [route, setRoute] = useState(() => normalize(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(normalize(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

function normalize(hash: string): string {
  const raw = hash.replace(/^#/, '');
  return raw === '' ? '/' : raw;
}

export function navigate(path: string): void {
  if (window.location.hash !== `#${path}`) window.location.hash = path;
}
