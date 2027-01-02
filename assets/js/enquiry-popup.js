/* Automatic enquiry popup for the main project pages.
   Self-contained: builds its own dialog and styles, so it does not depend on the page's CSS or JS.

   Add to a page:
   <script src="/assets/js/enquiry-popup.js" defer data-enquiry-popup
           data-project="Candeur Eternia" data-configs="2 BHK|2.5 BHK|3 BHK"
           data-accent="#C9A84C" data-ink="#1a1a1a" data-wa="Hi, I'm interested in ..."></script>

   Optional attributes: data-delay="15000" (ms), data-mobile="off" (no popup on phones), data-accent-text="#fff".
   Opens once per visit, 15 seconds after the page has loaded.
   Skipped if: an enquiry was sent in the last 7 days, it was already shown this visit,
   the URL has ?popup=0, or the visitor is typing in a form field. */
(function () {
  'use strict';
  var s = document.querySelector('script[data-enquiry-popup]');
  if (!s) return;

  var PROJECT = s.getAttribute('data-project') || 'Candeur';
  var CONFIGS = (s.getAttribute('data-configs') || '').split('|').filter(Boolean);
  var ACCENT = s.getAttribute('data-accent') || '#20b068';
  var ACCENT_TEXT = s.getAttribute('data-accent-text') || '#111';
  var INK = s.getAttribute('data-ink') || '#0b2a22';
  var DELAY = parseInt(s.getAttribute('data-delay') || '15000', 10);
  var WA = 'https://wa.me/919391954743?text=' + encodeURIComponent(s.getAttribute('data-wa') || ('Hi, I\'m interested in ' + PROJECT + '. Please share price and details.'));
  var FORM_URL = 'https://formspree.io/f/mjgpzezo';
  var CONVERSION = 'AW-18573329414/88SUCLrtm7gdEIaIuphF';
  var KEYS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

  var qs = new URLSearchParams(window.location.search);
  if (qs.get('popup') === '0') return;
  if (s.getAttribute('data-mobile') === 'off' && window.matchMedia('(max-width: 767px)').matches) return;
  try {
    var sent = parseInt(localStorage.getItem('lp_lead_sent') || '0', 10);
    if (sent && Date.now() - sent < 7 * 24 * 3600 * 1000) return;
    if (sessionStorage.getItem('lp_popup_shown')) return;
  } catch (e) { /* storage blocked: show once per page load */ }

  function ev(name, params) { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); }

  /* remember ad click ids / UTM values so each lead shows where it came from */
  var tracking = {};
  KEYS.forEach(function (k) {
    var v = qs.get(k);
    try { if (v) sessionStorage.setItem('lp_' + k, v); else v = sessionStorage.getItem('lp_' + k); } catch (e) {}
    if (v) tracking[k] = v;
  });

  /* ---------- build the dialog ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#autoEnq{border:0;border-radius:14px;padding:0;max-width:430px;width:calc(100% - 32px);margin:auto;position:fixed;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:' + INK + '}' +
    '#autoEnq::backdrop{background:rgba(0,0,0,.65)}' +
    '#autoEnq form{position:relative;background:#fff;border-radius:14px;padding:24px;border-top:4px solid ' + ACCENT + ';line-height:1.45}' +
    '#autoEnq h3{font-size:1.2rem;margin:0 0 2px;padding-right:24px}' +
    '#autoEnq .ae-sub{font-size:.85rem;color:#666;margin:0 0 14px}' +
    '#autoEnq label{display:block;font-size:.8rem;font-weight:600;margin:0 0 10px}' +
    '#autoEnq input[type=text],#autoEnq input[type=tel],#autoEnq select{display:block;width:100%;margin:4px 0 0;padding:12px;border:1px solid #cfcfcf;border-radius:8px;font:inherit;font-size:16px;background:#fff;color:#111;box-sizing:border-box}' +
    '#autoEnq input:focus,#autoEnq select:focus{outline:2px solid ' + ACCENT + ';border-color:' + ACCENT + '}' +
    '#autoEnq input.ae-bad{border-color:#d93025}' +
    '#autoEnq .ae-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
    '#autoEnq .ae-btn{display:block;width:100%;border:0;cursor:pointer;font:inherit;font-weight:700;padding:13px;border-radius:8px;background:' + ACCENT + ';color:' + ACCENT_TEXT + '}' +
    '#autoEnq .ae-btn:disabled{opacity:.6;cursor:wait}' +
    '#autoEnq .ae-x{position:absolute;right:10px;top:6px;background:none;border:0;font-size:1.7rem;line-height:1;cursor:pointer;color:#666}' +
    '#autoEnq .ae-consent{font-size:.7rem;color:#777;margin:10px 0 0}' +
    '#autoEnq .ae-msg{font-size:.88rem;margin-top:10px;padding:10px;border-radius:8px;background:#eaf7ee;color:#146c2e}' +
    '#autoEnq .ae-msg.ae-err{background:#fdecea;color:#a1231a}' +
    '#autoEnq .ae-msg a{font-weight:700;color:inherit}';

  var opts = '<option value="">Select configuration</option>' + CONFIGS.map(function (c) { return '<option>' + c.replace(/</g, '&lt;') + '</option>'; }).join('');
  var dlg = document.createElement('dialog');
  dlg.id = 'autoEnq';
  dlg.setAttribute('aria-label', 'Enquiry form');
  dlg.innerHTML =
    '<form novalidate>' +
    '<button class="ae-x" type="button" aria-label="Close">&times;</button>' +
    '<h3>Get the Price Sheet &amp; Site Visit</h3>' +
    '<p class="ae-sub">' + PROJECT.replace(/</g, '&lt;') + ': enter your details and we will send the price sheet and floor plans.</p>' +
    '<label>Your name<input type="text" name="name" autocomplete="name" placeholder="Full name"></label>' +
    '<label>Mobile number<input type="tel" name="phone" inputmode="numeric" autocomplete="tel" placeholder="10-digit mobile"></label>' +
    (CONFIGS.length ? '<label>Interested in<select name="config">' + opts + '</select></label>' : '') +
    '<input class="ae-hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">' +
    '<button class="ae-btn" type="submit">Get Price Sheet</button>' +
    '<p class="ae-consent">By submitting, you agree to be contacted by our team by call, SMS or WhatsApp about this project.</p>' +
    '<p class="ae-msg" role="status" hidden></p>' +
    '</form>';

  function build() {
    document.head.appendChild(css);
    document.body.appendChild(dlg);
    var form = dlg.querySelector('form'), msg = dlg.querySelector('.ae-msg'), btn = dlg.querySelector('.ae-btn');
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    dlg.querySelector('.ae-x').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    function show(html, err) { msg.hidden = false; msg.className = 'ae-msg' + (err ? ' ae-err' : ''); msg.innerHTML = html; }
    function cleanPhone(v) {
      var d = String(v || '').replace(/\D/g, '');
      if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
      if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
      return d;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = form.querySelector('[name=name]'), phoneEl = form.querySelector('[name=phone]');
      nameEl.classList.remove('ae-bad'); phoneEl.classList.remove('ae-bad'); msg.hidden = true;
      var name = nameEl.value.trim(), phone = cleanPhone(phoneEl.value);
      if (name.length < 2) { nameEl.classList.add('ae-bad'); nameEl.focus(); show('Please enter your name.', true); return; }
      if (!/^[6-9]\d{9}$/.test(phone)) { phoneEl.classList.add('ae-bad'); phoneEl.focus(); show('Please enter a valid 10-digit mobile number.', true); return; }
      if (form.querySelector('[name=_gotcha]').value) return; /* bot */
      var cfg = form.querySelector('[name=config]');
      var payload = {
        _subject: 'New Enquiry - ' + PROJECT + ' (Auto Popup)',
        name: name, phone: phone, config: cfg ? cfg.value : '',
        interest: 'Auto Popup (' + (dlg.getAttribute('data-trigger') || 'timer') + ')',
        project: PROJECT, source: 'Popup - ' + PROJECT,
        page_url: window.location.href.split('?')[0]
      };
      KEYS.forEach(function (k) { if (tracking[k]) payload[k] = tracking[k]; });
      btn.disabled = true; var label = btn.textContent; btn.textContent = 'Sending...';
      fetch(FORM_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (res) {
          if (!res.ok) throw new Error('bad status ' + res.status);
          ev('conversion', { send_to: CONVERSION });
          ev('generate_lead', { project: PROJECT, lead_source: 'Popup - ' + PROJECT, config: payload.config || 'unspecified' });
          try { localStorage.setItem('lp_lead_sent', String(Date.now())); } catch (err) {}
          form.reset(); btn.textContent = 'Submitted';
          show('Thank you, ' + name.replace(/[<>&"]/g, '') + '. Our team will call you shortly. Want details now? <a href="' + WA + '" target="_blank" rel="noopener">Chat on WhatsApp</a>.', false);
          setTimeout(close, 4500);
        })
        .catch(function () {
          btn.disabled = false; btn.textContent = label;
          show('Something went wrong. Please call <a href="tel:+919391954743">+91 93919 54743</a> or <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp us</a>.', true);
        });
    });
  }

  /* ---------- when to open ---------- */
  var done = false, tries = 0, built = false;
  function typing() {
    var a = document.activeElement;
    return a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.type !== 'hidden' && !a.closest('dialog');
  }
  function open(reason) {
    if (done) return;
    if ((built && dlg.open) || document.hidden || typing()) {   /* do not interrupt; try again shortly */
      if (++tries <= 6) setTimeout(function () { open(reason); }, 4000);
      return;
    }
    done = true;
    try { sessionStorage.setItem('lp_popup_shown', '1'); } catch (e) {}
    if (!built) { build(); built = true; }
    dlg.setAttribute('data-trigger', reason);
    ev('popup_shown', { project: PROJECT, trigger: reason });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function arm() { setTimeout(function () { open('timer'); }, DELAY); }
  if (document.readyState === 'complete') arm(); else window.addEventListener('load', arm);
})();
