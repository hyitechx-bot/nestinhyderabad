/* Shared lead saver.
   Sends a lead to the Formspree inbox (same one every other form on the site uses), so the
   name and number are kept even if the visitor never presses Send in WhatsApp.

   Usage (before opening WhatsApp):
     window.nihSaveLead({ name, phone, project, budget, config, interest, source, conversion });

   - Uses fetch keepalive, so the request still completes if the tab changes or the page navigates.
   - Adds the page URL and any ad click id / UTM values seen in this visit.
   - Fires the GA4 "generate_lead" event. Pass conversion:true to also fire the Google Ads conversion
     (leave it off where the page already fires that conversion itself). */
(function () {
  'use strict';
  if (window.nihSaveLead) return;

  var FORM_URL = 'https://formspree.io/f/mjgpzezo';
  var CONVERSION = 'AW-18573329414/88SUCLrtm7gdEIaIuphF';
  var KEYS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

  function cleanPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }

  function tracking() {
    var out = {}, qs = new URLSearchParams(window.location.search);
    KEYS.forEach(function (k) {
      var v = qs.get(k);
      try { if (v) sessionStorage.setItem('lp_' + k, v); else v = sessionStorage.getItem('lp_' + k); } catch (e) {}
      if (v) out[k] = v;
    });
    return out;
  }

  window.nihSaveLead = function (f) {
    f = f || {};
    var source = f.source || 'Website form';
    var phone = cleanPhone(f.phone);
    var payload = {
      _subject: 'New Enquiry - ' + (f.project || document.title) + ' (' + source + ')',
      name: f.name || '',
      phone: phone || String(f.phone || ''),
      project: f.project || '',
      budget: f.budget || '',
      config: f.config || '',
      interest: f.interest || '',
      source: source,
      page_url: window.location.href.split('?')[0]
    };
    var t = tracking();
    Object.keys(t).forEach(function (k) { payload[k] = t[k]; });

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'generate_lead', { lead_source: source, project: payload.project || 'unspecified' });
      if (f.conversion) window.gtag('event', 'conversion', { send_to: CONVERSION });
    }

    return fetch(FORM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  };
})();
