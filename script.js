/* Shared navigation and motion.
   Content is visible by default. Only when motion is allowed does this
   script add .motion-ready, which applies the initial animation states. */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var menu = document.getElementById('menu-btn');
  var nav = document.getElementById('nav-links');
  var head = document.querySelector('.site-head');

  function updateHead() {
    if (head) head.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  updateHead();
  window.addEventListener('scroll', updateHead, { passive: true });

  if (menu && nav) {
    function closeMenu(restoreFocus) {
      nav.classList.remove('open');
      menu.setAttribute('aria-expanded', 'false');
      menu.textContent = 'Menu';
      if (restoreFocus) menu.focus();
    }
    menu.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
      menu.textContent = open ? 'Close' : 'Menu';
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('open')) closeMenu(true);
    });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('.nav') && nav.classList.contains('open')) closeMenu(false);
    });
    window.matchMedia('(min-width: 801px)').addEventListener('change', function (event) {
      if (event.matches) closeMenu(false);
    });
  }


  /* Theme picker. Runs before the reduced-motion return below so the
     choice works for every visitor. The matching inline script in each
     page head applies the saved theme before first paint. */
  var THEMES = {
    'light-editorial': { name: 'Light Editorial', bar: '#f7f5f0' },
    'warm-clay': { name: 'Warm Clay', bar: '#100e0c' },
    'deep-space': { name: 'Deep Space', bar: '#070b14' },
    'ink-paper': { name: 'Ink and Paper', bar: '#f4efe6' },
    'emerald-terminal': { name: 'Emerald Terminal', bar: '#06110c' }
  };
  var THEME_KEYS = Object.keys(THEMES);
  function applyTheme(key, save) {
    if (!THEMES[key]) key = 'light-editorial';
    document.documentElement.setAttribute('data-theme', key);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEMES[key].bar);
    document.querySelectorAll('[data-theme-choice]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-theme-choice') === key));
    });
    document.querySelectorAll('.theme-cycle').forEach(function (btn) {
      btn.setAttribute('data-current', key);
      btn.setAttribute('aria-label', 'Change colour theme, current theme ' + THEMES[key].name);
      btn.setAttribute('title', 'Theme: ' + THEMES[key].name + ', click to change');
    });
    var label = document.querySelector('.theme-name');
    if (label) label.textContent = THEMES[key].name;
    if (save) {
      try { localStorage.setItem('portfolio-theme', key); } catch (e) { /* private mode */ }
    }
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light-editorial', false);
  document.querySelectorAll('[data-theme-choice]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyTheme(btn.getAttribute('data-theme-choice'), true);
    });
  });
  document.querySelectorAll('.theme-cycle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme') || 'light-editorial';
      var next = THEME_KEYS[(THEME_KEYS.indexOf(current) + 1) % THEME_KEYS.length];
      applyTheme(next, true);
    });
  });
  window.addEventListener('storage', function (event) {
    if (event.key === 'portfolio-theme') applyTheme(event.newValue, false);
  });

  if (reduced.matches || !('IntersectionObserver' in window)) return;

  var root = document.documentElement;
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  var counterState = new WeakMap();
  var startedCounters = new WeakSet();

  function setCounterFinal(el) {
    var state = counterState.get(el);
    if (state) el.textContent = state.original;
  }

  function startCounter(el, delay) {
    if (startedCounters.has(el)) return;
    startedCounters.add(el);
    var state = counterState.get(el);
    if (!state) return;

    window.setTimeout(function () {
      if (reduced.matches) {
        setCounterFinal(el);
        return;
      }
      var started;
      var duration = 1300;
      function frame(now) {
        if (reduced.matches) {
          setCounterFinal(el);
          return;
        }
        if (!started) started = now;
        var progress = Math.min((now - started) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = String(Math.round(state.end * eased));
        if (progress < 1) requestAnimationFrame(frame);
        else setCounterFinal(el);
      }
      requestAnimationFrame(frame);
    }, delay);
  }

  counters.forEach(function (el) {
    var original = el.textContent;
    counterState.set(el, {
      end: Number(el.getAttribute('data-count')),
      original: original
    });
    /* Keep the final number available to assistive technology. */
    el.setAttribute('aria-label', original);
    el.textContent = '0';
  });

  /* Hero and case-study opening elements use the same reveal system.
     Preset delays apply only when the element starts in the first viewport,
     so a later scroll to the stats does not inherit a long intro delay. */
  var introPlan = [
    ['.hero-status', 0],
    ['.hero-role', 430],
    ['.hero-copy', 530],
    ['.hero-actions', 630],
    ['.hero-aside', 580],
    ['.case-back', 0]
  ];
  introPlan.forEach(function (item) {
    document.querySelectorAll(item[0]).forEach(function (el) {
      el.classList.add('intro-reveal');
      if (el.getBoundingClientRect().top < window.innerHeight) {
        el.setAttribute('data-intro-delay', String(item[1]));
      }
    });
  });
  document.querySelectorAll('.stat').forEach(function (el, index) {
    el.classList.add('intro-reveal');
    if (el.getBoundingClientRect().top < window.innerHeight) {
      el.setAttribute('data-intro-delay', String(720 + index * 80));
    }
  });

  root.classList.add('motion-ready');

  var targets = document.querySelectorAll(
    '.reveal, .intro-reveal, .line-reveal, .shot-frame, [data-count]'
  );

  function reveal(el, delay) {
    if (el.classList.contains('is-inview')) return;

    if (el.classList.contains('line-reveal')) {
      el.querySelectorAll(':scope > span > span').forEach(function (line, index) {
        line.style.transitionDelay = String(delay + index * 110) + 'ms';
      });
    } else {
      el.style.transitionDelay = String(delay) + 'ms';
    }
    var shotImage = el.classList.contains('shot-frame')
      ? el.querySelector('img')
      : el.querySelector('.case-shots img, img');
    if (shotImage && (el.classList.contains('shot-frame') || el.tagName === 'FIGURE')) {
      shotImage.style.transitionDelay = String(delay) + 'ms';
    }
    el.classList.add('is-inview');

    window.setTimeout(function () {
      el.style.transitionDelay = '';
      if (shotImage) shotImage.style.transitionDelay = '';
      if (el.classList.contains('line-reveal')) {
        el.querySelectorAll(':scope > span > span').forEach(function (line) {
          line.style.transitionDelay = '';
        });
      }
    }, delay + 1050);

    if (el.hasAttribute('data-count')) {
      startCounter(el, delay + 180);
    }
    var counter = el.querySelector ? el.querySelector('[data-count]') : null;
    if (counter) startCounter(counter, delay + 180);
  }

  var observer = new IntersectionObserver(function (entries) {
    var entering = [];

    entries.forEach(function (entry) {
      var el = entry.target;
      if (entry.isIntersecting) {
        entering.push(entry);
      } else if (entry.boundingClientRect.bottom < 0) {
        /* A restored scroll position or anchor jump should not leave
           already-passed content hidden. */
        observer.unobserve(el);
        reveal(el, 0);
      }
    });

    entering
      .sort(function (a, b) {
        var topDifference = a.boundingClientRect.top - b.boundingClientRect.top;
        if (topDifference !== 0) return topDifference;
        return a.boundingClientRect.left - b.boundingClientRect.left;
      })
      .forEach(function (entry, index) {
        var el = entry.target;
        observer.unobserve(el);
        if (reduced.matches) {
          el.classList.add('is-inview');
          setCounterFinal(el);
          return;
        }
        var preset = el.getAttribute('data-intro-delay');
        var delay;
        if (preset !== null) {
          delay = Number(preset);
        } else if (el.classList.contains('line-reveal')) {
          delay = el.getBoundingClientRect().top < window.innerHeight ? 90 : 0;
        } else if (el.classList.contains('shot-frame')) {
          delay = 90;
        } else {
          delay = Math.min(index * 70, 280);
        }
        reveal(el, delay);
      });
  }, {
    threshold: 0,
    rootMargin: '0px 0px -8% 0px'
  });

  targets.forEach(function (el) { observer.observe(el); });


  /* Safety net: project screenshots must never stay clipped blank. If an
     observer callback is missed (fast scroll, restored position, anchor
     jump), anything in or near the viewport is revealed on scroll and on
     a short timer. A frame whose image failed to load is unclipped at
     once so its border and alt text show instead of empty space. */
  document.querySelectorAll('.shot-frame img, .case-shots img').forEach(function (img) {
    function markMissing() {
      var frame = img.closest('.shot-frame, figure');
      if (frame) frame.classList.add('is-inview', 'shot-missing');
    }
    if (img.complete && img.naturalWidth === 0) markMissing();
    img.addEventListener('error', markMissing);
  });
  function revealNearViewport() {
    targets.forEach(function (el) {
      if (el.classList.contains('is-inview')) return;
      var rect = el.getBoundingClientRect();
      /* Only rescue what is already on screen or already passed. Revealing
         elements below the fold here would finish their animation before
         the visitor ever sees it, which reads as no animation at all. */
      var passed = rect.bottom < 0;
      var shotOnScreen = (el.classList.contains('shot-frame') || el.tagName === 'FIGURE') &&
        rect.top < window.innerHeight && rect.bottom > 0;
      if (passed || shotOnScreen) {
        observer.unobserve(el);
        reveal(el, 0);
      }
    });
  }
  window.addEventListener('scroll', revealNearViewport, { passive: true });
  window.setTimeout(revealNearViewport, 1200);
  window.setTimeout(revealNearViewport, 3000);

  reduced.addEventListener('change', function (event) {
    if (!event.matches) return;
    observer.disconnect();
    root.classList.remove('motion-ready');
    targets.forEach(function (el) {
      el.classList.add('is-inview');
      el.style.transitionDelay = '';
      if (el.classList.contains('line-reveal')) {
        el.querySelectorAll(':scope > span > span').forEach(function (line) {
          line.style.transitionDelay = '';
        });
      }
    });
    counters.forEach(setCounterFinal);
  });
})();
