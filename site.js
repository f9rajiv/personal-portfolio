// Small enhancements: email reveal, dark mode toggle, grouped gallery + lightbox.
// Without this file the page still works: gallery photos are plain links.
(function () {
  'use strict';

  // ---------- email (kept out of the HTML source to slow down spam bots) ----------
  var rot13 = function (s) {
    return s.replace(/[a-z]/gi, function (c) {
      var b = c <= 'Z' ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
    });
  };
  var ebtn = document.getElementById('iemail');
  var demail = document.getElementById('demail');
  if (ebtn && demail) {
    var shown = false;
    ebtn.addEventListener('click', function () {
      if (!demail.firstChild) {
        var addr = rot13(demail.getAttribute('data-e'));
        var a = document.createElement('a');
        a.href = 'mailto:' + addr;
        a.textContent = addr;
        demail.appendChild(a);
        demail.appendChild(document.createElement('br'));
        demail.appendChild(document.createTextNode(demail.getAttribute('data-note')));
      }
      shown = !shown;
      demail.style.opacity = shown ? 1 : 0;
      ebtn.setAttribute('aria-expanded', String(shown));
    });
  }

  // ---------- dark / light mode ----------
  var rootEl = document.documentElement;
  var tbtn = document.getElementById('itheme');
  if (tbtn) {
    var icon = tbtn.querySelector('i');
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var isDark = function () {
      var t = rootEl.getAttribute('data-theme');
      return t ? t === 'dark' : !!(mq && mq.matches);
    };
    var paint = function () {
      var d = isDark();
      icon.className = d ? 'fas fa-sun' : 'fas fa-moon';
      tbtn.title = d ? 'switch to light mode' : 'switch to dark mode';
      tbtn.setAttribute('aria-label', tbtn.title);
    };
    tbtn.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      rootEl.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      paint();
    });
    if (mq && mq.addEventListener) mq.addEventListener('change', paint);
    paint();
  }

  // ---------- gallery ----------
  // Each .card holds one or more <a href="full.webp"><img src="thumb.webp" alt=""></a>
  // links. Cards with several photos become a swipeable carousel.
  var cards = document.querySelectorAll('#gallery .card');
  if (!cards.length) return;
  var groups = [];
  var SWIPE = 0.18; // fraction of the width a swipe must travel

  // Horizontal swipe on `el`. Calls onMove(dx) while dragging and onEnd(dx, width).
  // Vertical movement is left to the browser so the page still scrolls.
  function swipe(el, onMove, onEnd) {
    var x0 = 0, y0 = 0, dx = 0, id = null, dragging = false, decided = false;
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0;
      dragging = false; decided = false;
    });
    el.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (!decided) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        decided = true;
        dragging = Math.abs(mx) > Math.abs(my);
        if (!dragging) { id = null; return; }
        try { el.setPointerCapture(id); } catch (err) {}
      }
      dx = mx;
      onMove(dx);
    });
    var end = function (e) {
      if (e.pointerId !== id) return;
      id = null;
      if (dragging) {
        el._justSwiped = Math.abs(dx) > 6;
        onEnd(dx, el.clientWidth || 1);
        setTimeout(function () { el._justSwiped = false; }, 0);
      }
      dragging = false;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', function (e) { dx = 0; end(e); });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  // Lightbox
  var lb = document.getElementById('lightbox');
  var lbImg = lb.querySelector('.lb-img');
  var lbTitle = lb.querySelector('.lb-title');
  var lbCount = lb.querySelector('.lb-count');
  var lbPrev = lb.querySelector('.lb-prev');
  var lbNext = lb.querySelector('.lb-next');
  var lbClose = lb.querySelector('.lb-close');
  var lbStage = lb.querySelector('.lb-stage');
  var cur = { g: 0, i: 0, card: null };
  var lastFocus = null;

  function lbShow(i) {
    var g = groups[cur.g], n = g.photos.length;
    cur.i = (i + n) % n;
    var p = g.photos[cur.i];
    lbImg.classList.add('loading');
    lbImg.onload = function () { lbImg.classList.remove('loading'); };
    lbImg.src = p.src;
    lbImg.alt = p.alt;
    lbTitle.textContent = g.title;
    lbCount.textContent = n > 1 ? (cur.i + 1) + ' / ' + n : '';
    lbPrev.hidden = lbNext.hidden = n < 2;
    // preload neighbours
    if (n > 1) [cur.i + 1, cur.i - 1].forEach(function (k) {
      new Image().src = g.photos[(k + n) % n].src;
    });
  }
  function lbOpen(gi, i, card) {
    cur.g = gi; cur.card = card;
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    lbShow(i);
    lbClose.focus();
  }
  function lbCloseFn() {
    lb.hidden = true;
    document.body.style.overflow = '';
    lbImg.removeAttribute('src');
    if (cur.card && cur.card._go) cur.card._go(cur.i, true);
    // return focus to the photo now showing in the card (it may differ from the one clicked)
    var back = cur.card ? cur.card.querySelectorAll('.gslide a')[cur.i] : lastFocus;
    if (back && back.focus) back.focus({ preventScroll: true });
  }
  lbClose.addEventListener('click', lbCloseFn);
  lbPrev.addEventListener('click', function () { lbShow(cur.i - 1); });
  lbNext.addEventListener('click', function () { lbShow(cur.i + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target === lb.querySelector('.lb-fig')) lbCloseFn(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') { lbCloseFn(); }
    else if (e.key === 'ArrowLeft' && !lbPrev.hidden) { lbShow(cur.i - 1); }
    else if (e.key === 'ArrowRight' && !lbNext.hidden) { lbShow(cur.i + 1); }
    else if (e.key === 'Tab') {
      // keep focus inside the dialog
      var f = [lbClose, lbPrev, lbNext].filter(function (b) { return !b.hidden; });
      var at = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  swipe(lbStage, function (dx) {
    lbImg.style.transform = 'translateX(' + dx + 'px)';
  }, function (dx, w) {
    lbImg.style.transform = '';
    if (groups[cur.g].photos.length > 1 && Math.abs(dx) > Math.min(80, w * SWIPE)) lbShow(cur.i + (dx < 0 ? 1 : -1));
  });

  // Cards
  Array.prototype.forEach.call(cards, function (card, gi) {
    var box = card.querySelector('.ccimg');
    var links = Array.prototype.slice.call(box.querySelectorAll('a'));
    var desc = card.querySelector('.cdesc');
    var n = links.length;
    var idx = 0;
    var title = desc.textContent.trim();
    groups.push({
      title: title,
      photos: links.map(function (a) {
        var img = a.querySelector('img');
        return { src: a.getAttribute('href'), alt: img ? img.alt : '' };
      })
    });

    // wrap the links in a sliding track
    var track = document.createElement('div');
    track.className = 'gtrack';
    var slides = links.map(function (a, i) {
      var slide = document.createElement('div');
      slide.className = 'gslide';
      slide.appendChild(a);
      track.appendChild(slide);
      var img = a.querySelector('img');
      if (img) img.draggable = false;
      a.addEventListener('click', function (e) {
        e.preventDefault();
        if (track._justSwiped) return;
        lbOpen(gi, i, card);
      });
      return slide;
    });
    box.appendChild(track);
    if (n < 2) return;

    card.classList.add('multi');
    card.setAttribute('role', 'group');
    card.setAttribute('aria-roledescription', 'carousel');
    card.setAttribute('aria-label', title);
    var more = document.createElement('span');
    more.className = 'cnum';
    more.textContent = ' \u00b7 ' + n + ' photos';
    desc.appendChild(more);

    var button = function (cls, label, ch) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'gnav ' + cls;
      b.setAttribute('aria-label', label);
      b.innerHTML = '<span aria-hidden="true">' + ch + '</span>';
      box.appendChild(b);
      return b;
    };
    var prev = button('gprev', 'Previous photo', '&#8249;');
    var next = button('gnext', 'Next photo', '&#8250;');
    var dotsBox = document.createElement('div');
    dotsBox.className = 'gdots';
    dotsBox.setAttribute('aria-hidden', 'true');
    var dots = links.map(function () { return dotsBox.appendChild(document.createElement('span')); });
    box.appendChild(dotsBox);
    var count = document.createElement('div');
    count.className = 'gcount';
    count.setAttribute('aria-live', 'polite');
    box.appendChild(count);

    function go(i, instant) {
      idx = Math.max(0, Math.min(n - 1, i));
      track.style.transition = instant ? 'none' : '';
      track.style.transform = 'translateX(' + (-idx * 100) + '%)';
      if (instant) { void track.offsetWidth; track.style.transition = ''; }
      for (var k = 0; k < n; k++) {
        slides[k].setAttribute('aria-hidden', k === idx ? 'false' : 'true');
        links[k].tabIndex = k === idx ? 0 : -1;
        dots[k].className = k === idx ? 'on' : '';
      }
      prev.disabled = idx === 0;
      next.disabled = idx === n - 1;
      count.textContent = (idx + 1) + ' / ' + n;
    }
    card._go = go;
    go(0, true);

    prev.addEventListener('click', function () { go(idx - 1); });
    next.addEventListener('click', function () { go(idx + 1); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(idx - 1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { go(idx + 1); e.preventDefault(); }
    });
    swipe(track, function (dx) {
      // resist at the ends
      if ((idx === 0 && dx > 0) || (idx === n - 1 && dx < 0)) dx /= 3;
      track.style.transition = 'none';
      track.style.transform = 'translateX(calc(' + (-idx * 100) + '% + ' + dx + 'px))';
    }, function (dx, w) {
      go(Math.abs(dx) > w * SWIPE ? idx + (dx < 0 ? 1 : -1) : idx);
    });
  });
})();
