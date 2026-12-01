/* Read-only demo notice for the static operations manual. */
(function () {
  'use strict';

  function buildBanner(purchaseUrl) {
    var banner = document.createElement('div');
    banner.className = 'demo-mode-banner';
    banner.setAttribute('role', 'status');

    var badge = document.createElement('span');
    badge.className = 'demo-mode-badge';
    badge.textContent = 'READ-ONLY DEMO';

    var strong = document.createElement('strong');
    strong.textContent = 'Preview mode.';

    var copy = document.createElement('span');
    copy.textContent = 'Creating, editing and deleting platform data is disabled for every account. Explore the live storefront, the operations console and the Content Studio.';

    var link = document.createElement('a');
    link.href = purchaseUrl || 'https://www.codester.com/items/promote/77700/perfumz-a-complete-perfume-e-commerce-platform';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Get the full installation';

    banner.appendChild(badge);
    banner.appendChild(strong);
    banner.appendChild(copy);
    banner.appendChild(link);
    return banner;
  }

  // Only ask the app for its demo state when this page is served by the app.
  // On a standalone documentation host (Cloudflare Pages) there is no
  // /demo/status/ endpoint, and an unconditional fetch would log a 404.
  var origin = (document.body && document.body.getAttribute('data-app-origin')) || '';
  var host = location.hostname;
  var local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  var sameApp = false;
  if (origin) {
    try {
      sameApp = new URL(origin, location.href).origin === location.origin;
    } catch (error) {
      sameApp = false;
    }
  }
  if (!sameApp && !local) return;

  fetch('/demo/status/', { headers: { Accept: 'application/json' } })
    .then(function (response) {
      if (!response.ok) return null;
      return response.json();
    })
    .then(function (data) {
      if (!data || !data.demo_mode) return;
      var banner = buildBanner(data.purchase_url);
      var anchor = document.querySelector('.skip-link');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(banner, anchor.nextSibling);
      else document.body.insertBefore(banner, document.body.firstChild);
      function syncHeight() {
        document.documentElement.style.setProperty('--demo-banner-h', banner.offsetHeight + 'px');
      }
      document.body.classList.add('has-demo-banner');
      syncHeight();
      window.addEventListener('resize', syncHeight);
    })
    .catch(function () {});
})();
