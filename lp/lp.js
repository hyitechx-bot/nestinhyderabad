/* Shared behaviour for the ad landing pages (/lp/*).
   Page config comes from data attributes on <body>:
   data-project, data-source, data-wa (WhatsApp prefilled text) */
(function () {
  'use strict';
  var body = document.body;
  var PROJECT = body.getAttribute('data-project') || '';
  var SOURCE = body.getAttribute('data-source') || PROJECT;
  var WA_TEXT = body.getAttribute('data-wa') || '';
  var FORM_URL = 'https://formspree.io/f/mjgpzezo';
  var WA_URL = 'https://wa.me/919391954743?text=' + encodeURIComponent(WA_TEXT);
  var CONVERSION = 'AW-18573329414/88SUCLrtm7gdEIaIuphF';

  function ev(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
  }

  /* Keep ad click ids / UTM values for the whole visit so each lead shows where it came from */
  var KEYS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var tracking = {};
  var qs = new URLSearchParams(window.location.search);
  KEYS.forEach(function (k) {
    var v = qs.get(k);
    try {
      if (v) sessionStorage.setItem('lp_' + k, v);
      else v = sessionStorage.getItem('lp_' + k);
    } catch (e) { /* storage blocked */ }
    if (v) tracking[k] = v;
  });

  /* Enquiry dialog */
  var dlg = document.getElementById('enqDialog');
  if (dlg) {
    document.querySelectorAll('[data-open]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var t = el.getAttribute('data-open');
        var h = dlg.querySelector('[data-title]');
        var i = dlg.querySelector('input[name=interest]');
        if (h) h.textContent = t;
        if (i) i.value = t;
        ev('open_enquiry_dialog', { project: PROJECT, interest: t });
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      });
    });
    var x = dlg.querySelector('.x');
    if (x) x.addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg && dlg.close) dlg.close(); });
  }

  /* Forms */
  function cleanPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }
  function show(msgEl, html, isErr) {
    msgEl.hidden = false;
    msgEl.className = 'msg' + (isErr ? ' err' : '');
    msgEl.innerHTML = html;
  }

  document.querySelectorAll('form.lp-form').forEach(function (form) {
    var msg = form.querySelector('.msg');
    var btn = form.querySelector('button[type=submit]');
    var label = btn.textContent;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = form.querySelector('[name=name]'), phoneEl = form.querySelector('[name=phone]');
      nameEl.classList.remove('bad'); phoneEl.classList.remove('bad');
      msg.hidden = true;

      var name = nameEl.value.trim();
      var phone = cleanPhone(phoneEl.value);
      if (name.length < 2) { nameEl.classList.add('bad'); nameEl.focus(); show(msg, 'Please enter your name.', true); return; }
      if (!/^[6-9]\d{9}$/.test(phone)) { phoneEl.classList.add('bad'); phoneEl.focus(); show(msg, 'Please enter a valid 10-digit mobile number.', true); return; }
      if (form.elements._gotcha && form.elements._gotcha.value) return; /* bot */

      var payload = {
        _subject: 'New Enquiry - ' + PROJECT + ' (Ad Landing Page)',
        name: name,
        phone: phone,
        config: form.elements.config ? form.elements.config.value : '',
        interest: form.elements.interest ? form.elements.interest.value : '',
        project: PROJECT,
        source: SOURCE,
        page_url: window.location.href.split('?')[0]
      };
      KEYS.forEach(function (k) { if (tracking[k]) payload[k] = tracking[k]; });

      btn.disabled = true; btn.textContent = 'Sending...';
      fetch(FORM_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res.ok) throw new Error('bad status ' + res.status);
        ev('conversion', { send_to: CONVERSION });
        ev('generate_lead', { project: PROJECT, lead_source: SOURCE, config: payload.config || 'unspecified' });
        form.reset();
        btn.textContent = 'Submitted';
        try { localStorage.setItem('lp_lead_sent', String(Date.now())); } catch (e) {}
        if (dlg && form.closest('dialog')) setTimeout(function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }, 4500);
        show(msg, 'Thank you, ' + name.replace(/[<>&"]/g, '') + '. Our team will call you shortly. Want details right now? <a href="' + WA_URL + '" target="_blank" rel="noopener">Chat on WhatsApp</a>.', false);
        setTimeout(function () { btn.disabled = false; btn.textContent = label; }, 4000);
      }).catch(function () {
        btn.disabled = false; btn.textContent = label;
        show(msg, 'Something went wrong. Please call <a href="tel:+919391954743">+91 93919 54743</a> or <a href="' + WA_URL + '" target="_blank" rel="noopener">WhatsApp us</a>.', true);
      });
    });
  });

  /* Automatic enquiry popup.
     Opens once per visit after a short delay, at 50% scroll, or when a desktop visitor moves to leave.
     Skipped when: the visitor already sent an enquiry (7 days), it was already shown this visit,
     the URL has ?popup=0, or the page sets data-popup="off".
     Optional: data-popup-delay="12000" (milliseconds) on <body>. */
  (function () {
    if (!dlg || body.getAttribute('data-popup') === 'off' || qs.get('popup') === '0') return;
    try {
      var sent = parseInt(localStorage.getItem('lp_lead_sent') || '0', 10);
      if (sent && Date.now() - sent < 7 * 24 * 3600 * 1000) return;
      if (sessionStorage.getItem('lp_popup_shown')) return;
    } catch (e) { /* storage blocked: still show once per page load */ }

    var done = false, tries = 0;
    var delay = parseInt(body.getAttribute('data-popup-delay') || '12000', 10);

    function typing() {
      var a = document.activeElement;
      return a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.type !== 'hidden' && !a.closest('dialog');
    }
    function open(reason) {
      if (done) return;
      if (dlg.open || document.hidden || typing()) {      /* do not interrupt; try again shortly */
        if (++tries <= 6) setTimeout(function () { open(reason); }, 4000);
        return;
      }
      done = true;
      try { sessionStorage.setItem('lp_popup_shown', '1'); } catch (e) {}
      var h = dlg.querySelector('[data-title]'), i = dlg.querySelector('input[name=interest]');
      if (h) h.textContent = 'Get the Price Sheet & Site Visit';
      if (i) i.value = 'Auto Popup (' + reason + ')';
      ev('popup_shown', { project: PROJECT, trigger: reason });
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    }

    setTimeout(function () { open('timer'); }, delay);
    window.addEventListener('scroll', function onScroll() {
      var h = document.documentElement;
      if (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) >= 0.5) { window.removeEventListener('scroll', onScroll); open('scroll'); }
    }, { passive: true });
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      setTimeout(function () {
        document.addEventListener('mouseout', function onOut(e) {
          if (!e.relatedTarget && e.clientY <= 0) { document.removeEventListener('mouseout', onOut); open('exit'); }
        });
      }, 5000);
    }
  })();
  /* Call / WhatsApp click tracking */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a') : null;
    if (!a || !a.href) return;
    if (a.href.indexOf('wa.me') > -1) ev('contact_whatsapp', { project: PROJECT, page: location.pathname });
    else if (a.href.indexOf('tel:') === 0) ev('contact_call', { project: PROJECT, page: location.pathname });
  }, { passive: true });
})();
