import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

registerSW({immediate: true});

function hideExternalHostBadges(): void {
  if (typeof document === 'undefined') return;
  const root = document.getElementById('root');
  const ignoredTags = new Set([
    'HEAD',
    'BODY',
    'SCRIPT',
    'STYLE',
    'LINK',
    'META',
    'TITLE',
    'NOSCRIPT',
    'TEMPLATE',
    'VITE-ERROR-OVERLAY',
  ]);

  const hideAndRemove = (el: Element) => {
    if (el instanceof HTMLElement) {
      el.style.setProperty('display', 'none', 'important');
      el.style.setProperty('visibility', 'hidden', 'important');
      el.style.setProperty('opacity', '0', 'important');
      el.style.setProperty('pointer-events', 'none', 'important');
    }
    el.remove();
  };

  const checkElement = (el: Element, isDirectShellChild: boolean) => {
    if (el === root || (root && root.contains(el))) return;
    if (ignoredTags.has(el.tagName)) return;

    const hasNetlifyAttr = Array.from(el.attributes).some(
      (attr) =>
        attr.name.toLowerCase().includes('netlify') ||
        attr.value.toLowerCase().includes('netlify')
    );
    const meta =
      `${el.tagName} ${el.id} ${typeof el.className === 'string' ? el.className : ''}`.toLowerCase();
    const shadowText = el.shadowRoot
      ? el.shadowRoot.innerHTML.toLowerCase()
      : '';
    const lightText = (el.textContent ?? '').toLowerCase();

    const isNetlifyAttr =
      hasNetlifyAttr ||
      meta.includes('netlify') ||
      shadowText.includes('netlify') ||
      lightText.includes('powered by netlify');

    const isUnknownBodyOverlay =
      isDirectShellChild &&
      (el.tagName.includes('-') ||
        el.shadowRoot !== null ||
        (el.children.length === 0 && lightText.trim() === '') ||
        el.tagName === 'IFRAME');

    let isFloatingCornerBadge = false;
    if (!isNetlifyAttr && !isUnknownBodyOverlay && el instanceof HTMLElement) {
      const style = window.getComputedStyle(el);
      if (style.position === 'fixed') {
        const rect = el.getBoundingClientRect();
        const nearBottomRight =
          rect.width > 0 &&
          rect.width <= 360 &&
          rect.height > 0 &&
          rect.height <= 140 &&
          rect.bottom >= window.innerHeight - 80 &&
          rect.right >= window.innerWidth - 80;
        if (nearBottomRight) {
          isFloatingCornerBadge = true;
        }
      }
    }

    if (isNetlifyAttr || isUnknownBodyOverlay || isFloatingCornerBadge) {
      hideAndRemove(el);
    }
  };

  const scan = () => {
    document
      .querySelectorAll(
        '#netlify-badge, .netlify-badge, netlify-badge, [id*="netlify" i], [class*="netlify" i], [data-netlify-badge], a[href*="netlify.com"], iframe[src*="netlify"]'
      )
      .forEach((el) => checkElement(el, false));

    if (document.body) {
      Array.from(document.body.children).forEach((el) =>
        checkElement(el, true)
      );
    }
    Array.from(document.documentElement.children).forEach((el) =>
      checkElement(el, true)
    );
  };

  scan();
  window.addEventListener('DOMContentLoaded', scan);
  window.addEventListener('load', scan);
  window.setTimeout(scan, 800);
  window.setTimeout(scan, 2200);

  const observer = new MutationObserver(() => {
    scan();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

hideExternalHostBadges();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
