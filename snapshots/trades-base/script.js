/* === Snapshot: trades-base === */
/* Per-snapshot JS. Loaded via GHL custom code or directly from the CDN:
   https://cdn.kalamazoowebsitedesign.com/snapshots/trades-base/script.js
   Hand-written, not Tailwind-compiled. Keep small and trade-business focused. */

(function () {
  'use strict';

  /* 1. Click-to-call tracking — pushes a dataLayer event when any tel: link is clicked.
        Trade clients live and die on phone calls; this gives GA4 a measurable event. */
  function initPhoneTracking() {
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      a.addEventListener('click', function () {
        if (window.dataLayer) {
          window.dataLayer.push({
            event: 'phone_click',
            phone: a.href.replace('tel:', '')
          });
        }
      });
    });
  }

  /* 2. Form submission tracking — listens for GHL's postMessage event from the
        embedded form iframe and forwards it to dataLayer for GA4 conversions. */
  function initFormTracking() {
    window.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'GHL_FORM_SUBMITTED' && window.dataLayer) {
        window.dataLayer.push({
          event: 'lead_form_submit',
          form_id: e.data.formId || 'unknown'
        });
      }
    });
  }

  /* 3. Auto-format phone inputs as (XXX) XXX-XXXX in any non-GHL form on the page.
        Skip inputs with [data-no-format] so client-coded forms can opt out. */
  function initPhoneFormat() {
    document.querySelectorAll('input[type="tel"]:not([data-no-format])').forEach(function (input) {
      input.addEventListener('input', function (e) {
        var v = e.target.value.replace(/\D/g, '').slice(0, 10);
        var out;
        if (v.length > 6) {
          out = '(' + v.slice(0, 3) + ') ' + v.slice(3, 6) + '-' + v.slice(6);
        } else if (v.length > 3) {
          out = '(' + v.slice(0, 3) + ') ' + v.slice(3);
        } else if (v.length > 0) {
          out = '(' + v;
        } else {
          out = '';
        }
        e.target.value = out;
      });
    });
  }

  /* 4. Sticky call-now bar on mobile. Reveal once the user scrolls past 50% of the
        page — they've engaged enough to consider calling, but haven't found the
        contact section yet. Element must exist with [data-sticky-call] attribute. */
  function initStickyCallBar() {
    var bar = document.querySelector('[data-sticky-call]');
    if (!bar) return;
    var shown = false;
    window.addEventListener('scroll', function () {
      var pct = (window.scrollY + window.innerHeight) / document.body.scrollHeight;
      if (pct > 0.5 && !shown) {
        bar.classList.add('is-visible');
        shown = true;
      }
    }, { passive: true });
  }

  /* 5. UTM source capture — reads utm_source from the URL and stashes it in
        localStorage so the GHL form (or our headless form pattern) can read it
        on submit, even if the user lands on / and submits from /contact. */
  function initUtmCapture() {
    var params = new URLSearchParams(window.location.search);
    var utm = params.get('utm_source');
    if (utm) {
      try { localStorage.setItem('kwd_utm_source', utm); } catch (e) { /* private mode */ }
    }
  }

  function init() {
    initPhoneTracking();
    initFormTracking();
    initPhoneFormat();
    initStickyCallBar();
    initUtmCapture();
  }

  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
