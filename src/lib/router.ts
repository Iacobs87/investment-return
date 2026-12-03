// Minimal hash router: works on GitHub Pages without server rewrites.
import { useEffect, useState } from 'react';

export type Route =
  | { name: 'dashboard' }
  | { name: 'comparisons' }
  | { name: 'case'; id: number }
  | { name: 'scenarios'; id?: number }
  | { name: 'methodology' }
  | { name: 'data' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').split('?')[0] ?? '';
  const [head, arg] = path.split('/');
  switch (head) {
    case 'comparatii':
      return { name: 'comparisons' };
    case 'caz':
      return Number.isFinite(Number(arg)) && arg ? { name: 'case', id: Number(arg) } : { name: 'dashboard' };
    case 'scenarii':
      return arg && Number.isFinite(Number(arg)) ? { name: 'scenarios', id: Number(arg) } : { name: 'scenarios' };
    case 'metodologie':
      return { name: 'methodology' };
    case 'date':
      return { name: 'data' };
    default:
      return { name: 'dashboard' };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'dashboard':
      return '#/';
    case 'comparisons':
      return '#/comparatii';
    case 'case':
      return `#/caz/${route.id}`;
    case 'scenarios':
      return route.id ? `#/scenarii/${route.id}` : '#/scenarii';
    case 'methodology':
      return '#/metodologie';
    case 'data':
      return '#/date';
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
