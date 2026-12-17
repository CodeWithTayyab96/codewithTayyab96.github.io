/* Shared navigation and motion. All content is visible until animation starts. */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var menu = document.getElementById('menu-btn');
  var nav = document.getElementById('nav-links');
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

  if (reduced.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  /* Animate only elements entering view. Nothing is hidden waiting for JS. */
  var targets = document.querySelectorAll('.reveal, .line-reveal, [data-count], .shot-frame');
  var active = [];
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      observer.unobserve(el);
      if (reduced.matches) return;
      if (el.hasAttribute('data-count')) {
        var end = Number(el.getAttribute('data-count'));
        var started;
        var original = el.textContent;
        /* Keep the final number available to assistive technology. */
        el.setAttribute('aria-label', original);
        function frame(now) {
          if (reduced.matches) { el.textContent = original; return; }
          if (!started) started = now;
          var progress = Math.min((now - started) / 700, 1);
          el.textContent = String(Math.round(end * (1 - Math.pow(1 - progress, 3))));
          if (progress < 1) requestAnimationFrame(frame);
          else el.textContent = original;
        }
        requestAnimationFrame(frame);
      } else if (el.classList.contains('line-reveal')) {
        el.querySelectorAll(':scope > span > span').forEach(function (line, index) {
          active.push(line.animate([
            { transform: 'translateY(12px)' }, { transform: 'none' }
          ], { duration: 620, delay: index * 65, easing: 'cubic-bezier(.22,1,.36,1)' }));
        });
      } else if (el.classList.contains('shot-frame')) {
        var image = el.querySelector('img');
        if (image) active.push(image.animate([
          { transform: 'scale(1.018)' }, { transform: 'scale(1)' }
        ], { duration: 850, easing: 'cubic-bezier(.22,1,.36,1)' }));
      } else {
        active.push(el.animate([
          { opacity: 0.65, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 550, easing: 'cubic-bezier(.22,1,.36,1)' }));
      }
    });
  }, { threshold: 0, rootMargin: '0px 0px 0px 0px' });
  targets.forEach(function (el) { observer.observe(el); });
  reduced.addEventListener('change', function (event) {
    if (event.matches) {
      observer.disconnect();
      active.forEach(function (animation) { animation.cancel(); });
    }
  });
})();
