/* Hero video loop: the still image paints first, then the video is fetched and faded in.
   Markup: <video class="hero-video js-hero-video" muted loop playsinline preload="none"
            data-src-desktop="..." data-src-mobile="..."> inside the .hero section. */
(function () {
  'use strict';
  var v = document.querySelector('.js-hero-video');
  if (!v) return;
  var hero = v.closest('.hero, .bp-hero, .lp-hero');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var c = navigator.connection || {};
  var slow = c.saveData || /(^|-)2g$/.test(c.effectiveType || '');
  if (reduce || slow) return;

  var mq = window.matchMedia('(max-width: 767px)');
  var visible = true, started = false;

  function src() { return mq.matches ? v.getAttribute('data-src-mobile') : v.getAttribute('data-src-desktop'); }
  function play() {
    if (!visible || document.hidden || !v.getAttribute('src')) return;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  function load() {
    var s = src();
    if (!s || v.getAttribute('src') === s) return;
    v.classList.remove('is-playing');
    v.setAttribute('src', s);
    v.load();
    play();
  }

  v.muted = true;
  v.addEventListener('playing', function () { v.classList.add('is-playing'); });
  v.addEventListener('error', function () { v.classList.remove('is-playing'); });

  function start() { if (started) return; started = true; load(); }
  if (document.readyState === 'complete') setTimeout(start, 400);
  else window.addEventListener('load', function () { setTimeout(start, 400); });

  if (mq.addEventListener) mq.addEventListener('change', function () { if (started) load(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) v.pause(); else play(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) play(); else v.pause();
    }, { threshold: 0.1 }).observe(hero);
  }
})();
