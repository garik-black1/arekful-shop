// Loaded before the UI. Only Telegram launches need the native bridge.
(function () {
  'use strict';
  const root = document.documentElement;
  const launch = new URLSearchParams(location.hash.slice(1));
  const embedded = launch.has('tgWebAppVersion') || launch.has('tgWebAppData') ||
    window.TelegramWebviewProxy || window.Telegram?.WebApp;
  let previous;
  try {
    if (!launch.has('tgWebAppVersion')) previous = JSON.parse(sessionStorage.getItem('arekful:insets'));
  } catch { /* Storage is optional in private WebViews. */ }
  if (!embedded && !previous) return;

  function apply(insets) {
    for (const edge of ['top', 'bottom', 'left', 'right']) {
      root.style.setProperty('--mini-' + edge, Math.max(0, Number(insets[edge]) || 0) + 'px');
    }
  }

  // Keep the header clear until the asynchronous native measurements arrive.
  const fullscreen = ['1', 'true'].includes(launch.get('tgWebAppFullscreen'));
  apply(previous || { top: fullscreen ? 84 : 0 });
  function connect() {
    const app = window.Telegram?.WebApp;
    if (!app) return;
    let last = null;
    function sync() {
      const insets = {};
      for (const edge of ['top', 'bottom', 'left', 'right']) {
        const system = app.safeAreaInset?.[edge] || 0;
        const controls = app.contentSafeAreaInset?.[edge] || 0;
        insets[edge] = system + controls;
      }
      if (app.isFullscreen && !app.contentSafeAreaInset?.top) {
        insets.top = (app.safeAreaInset?.top || 36) + 48;
      }
      const value = JSON.stringify(insets);
      if (last === value) return;
      last = value;
      apply(insets);
      try { sessionStorage.setItem('arekful:insets', value); } catch {}
    }
    for (const event of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'viewportChanged']) {
      app.onEvent(event, sync);
    }
    sync();
    function ready() {
      app.ready();
      document.dispatchEvent(new Event('mini-ready'));
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
    else ready();
  }
  if (window.Telegram?.WebApp) connect();
  else {
    const sdk = document.createElement('script');
    sdk.src = 'https://telegram.org/js/telegram-web-app.js?65';
    sdk.onload = connect;
    document.head.append(sdk);
  }
})();
