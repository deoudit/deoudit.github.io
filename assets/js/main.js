function toggleNav() {
  var nav = document.getElementById('navLinks');
  var open = nav.classList.toggle('open');
  var btn = document.querySelector('.nav-hamburger');
  if (btn) btn.setAttribute('aria-expanded', String(open));
}

(function () {
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', function () {
    markActiveNav();
    addScrollChrome();
    setupInstrument();
    setupSectionPills();
    loadPublications();
    setupReveal();
  });

  // ---------- Current page in top nav ----------
  function markActiveNav() {
    var path = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('#navLinks a').forEach(function (a) {
      if (a.getAttribute('href') === path) a.classList.add('active');
      a.addEventListener('click', function () {
        document.getElementById('navLinks').classList.remove('open');
      });
    });
  }

  // ---------- Progress bar + back to top ----------
  function addScrollChrome() {
    var bar = document.createElement('div');
    bar.className = 'scroll-progress';
    document.body.appendChild(bar);

    var btn = document.createElement('button');
    btn.className = 'to-top';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Back to top');
    btn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    document.body.appendChild(btn);

    var ticking = false;
    function update() {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      var p = max > 0 ? h.scrollTop / max : 0;
      bar.style.transform = 'scaleX(' + p + ')';
      btn.classList.toggle('show', h.scrollTop > 400);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  // ---------- Hero instrument: severity -> confidence advantage ----------
  function setupInstrument() {
    var box = document.getElementById('instrument');
    if (!box) return;
    var rows = Array.prototype.slice.call(box.querySelectorAll('.bar-row'));
    var btns = Array.prototype.slice.call(box.querySelectorAll('.sev'));
    var label = document.getElementById('sevLabel');
    var replay = document.getElementById('replay');
    var timer = null;

    function set(sev) {
      rows.forEach(function (r) {
        var v = parseFloat(r.getAttribute('data-values').split(',')[sev]);
        var neg = v < 0;
        var fill = r.querySelector('.bar-fill');
        var val = r.querySelector('.bar-val');
        fill.className = 'bar-fill ' + (neg ? 'neg' : 'pos');
        fill.style.width = Math.min(50, Math.abs(v) / 0.021 * 50).toFixed(1) + '%';
        val.className = 'bar-val ' + (neg ? 'neg' : 'pos');
        val.textContent = (neg ? '\u2212' : '+') + Math.abs(v).toFixed(4);
        r.classList.toggle('flipped', neg);
      });
      btns.forEach(function (b, i) {
        b.classList.toggle('on', i === sev);
        b.setAttribute('aria-pressed', String(i === sev));
      });
      if (label) label.textContent = sev;
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function play() {
      stop();
      var s = 0; set(0);
      timer = setInterval(function () {
        s++;
        if (s > 5) { stop(); return; }
        set(s);
      }, 1100);
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { stop(); set(i); });
    });
    if (replay) replay.addEventListener('click', play);

    set(0);
    if (reduceMotion) return;
    // Sweep through the severities once, the first time the chart is on screen.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); setTimeout(play, 600); }
      }, { threshold: 0.5 });
      io.observe(box);
    } else {
      setTimeout(play, 800);
    }
  }

  // ---------- Sticky section pills with active highlighting ----------
  function setupSectionPills() {
    var nav = document.querySelector('.section-pills[data-scrollspy]');
    if (!nav) return;
    var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });

    function onScroll() {
      var line = nav.getBoundingClientRect().bottom + 60;
      var current = 0;
      targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) current = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = targets.length - 1;
      links.forEach(function (a, i) {
        var on = i === current;
        a.classList.toggle('active', on);
        if (on && nav.scrollWidth > nav.clientWidth) {
          var l = a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2;
          nav.scrollTo({ left: l, behavior: 'auto' });
        }
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- Scroll reveal ----------
  function setupReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var els = document.querySelectorAll('.section > h3, .card, .pub-item, .news-list li, .compact-list li, .patent-box');
    els.forEach(function (el) { el.classList.add('reveal'); });
    document.documentElement.classList.add('reveal-ready');
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); obs.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach(function (el) {
      // Anything already on screen shows immediately.
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('in');
      else obs.observe(el);
    });
  }

  // ---------- Publications from publications.bib ----------
  var GROUPS = [
    { id: 'vision', title: 'Computer Vision', icon: 'fa-eye' },
    { id: 'fuzzy', title: 'Fuzzy Systems &amp; Optimization', icon: 'fa-project-diagram' }
  ];
  var CUSTOM = ['abbr', 'group', 'tldr', 'note', 'selected'];

  function loadPublications() {
    var root = document.getElementById('pub-list');
    if (!root || !window.fetch) return;
    fetch(root.getAttribute('data-bib') || 'publications.bib', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (txt) {
        var entries = parseBib(txt);
        if (!entries.length) return;           // keep the static fallback
        root.innerHTML = renderPubs(entries);
        setupPubFilter(root);
        if (document.documentElement.classList.contains('reveal-ready')) {
          root.querySelectorAll('.pub-item, .section > h3').forEach(function (el) { el.classList.add('reveal', 'in'); });
        }
      })
      .catch(function () { /* static fallback stays */ });
  }

  // Minimal BibTeX parser: handles nested braces and quoted values.
  function parseBib(src) {
    var out = [], i = 0;
    while ((i = src.indexOf('@', i)) !== -1) {
      var m = /^@(\w+)\s*\{\s*([^,\s]+)\s*,/.exec(src.slice(i));
      if (!m) { i++; continue; }
      var start = i, j = i + m[0].length, depth = 1;
      var body = j;
      while (j < src.length && depth > 0) {
        if (src[j] === '{') depth++;
        else if (src[j] === '}') depth--;
        j++;
      }
      var raw = src.slice(start, j);
      var fields = parseFields(src.slice(body, j - 1));
      fields._type = m[1].toLowerCase();
      fields._key = m[2];
      fields._raw = raw;
      out.push(fields);
      i = j;
    }
    return out;
  }
  function parseFields(s) {
    var f = {}, re = /(\w+)\s*=\s*/g, m;
    while ((m = re.exec(s))) {
      var k = m[1].toLowerCase(), p = re.lastIndex, v = '';
      if (s[p] === '{') {
        var d = 0, q = p;
        do { if (s[q] === '{') d++; else if (s[q] === '}') d--; q++; } while (q < s.length && d > 0);
        v = s.slice(p + 1, q - 1); re.lastIndex = q;
      } else if (s[p] === '"') {
        var e = s.indexOf('"', p + 1); v = s.slice(p + 1, e); re.lastIndex = e + 1;
      } else {
        var c = s.indexOf(',', p); if (c === -1) c = s.length; v = s.slice(p, c); re.lastIndex = c;
      }
      f[k] = v.replace(/\s+/g, ' ').trim();
    }
    return f;
  }

  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function clean(t) {  // strip BibTeX braces / escapes for display
    return esc(t).replace(/[{}]/g, '').replace(/\\&amp;/g, '&amp;').replace(/--/g, '&ndash;').replace(/'/g, '&rsquo;');
  }
  function authors(a) {
    return a.split(/\s+and\s+/).map(function (n) {
      var parts = n.split(',').map(function (x) { return x.trim(); });
      var name = parts.length === 2 ? parts[1] + ' ' + parts[0] : n.trim();
      name = clean(name);
      return /Deo/.test(name) && /Udit/.test(name) ? '<strong>' + name + '</strong>' : name;
    }).join(', ');
  }
  function publicBib(raw) {
    return raw.split('\n').filter(function (line) {
      var m = /^\s*(\w+)\s*=/.exec(line);
      return !(m && CUSTOM.indexOf(m[1].toLowerCase()) !== -1);
    }).join('\n').replace(/,(\s*\n\s*\})\s*$/, '$1');
  }

  function renderPubs(entries) {
    entries.sort(function (a, b) { return (b.year || 0) - (a.year || 0); });
    var counts = {};
    entries.forEach(function (e) { counts[e.group] = (counts[e.group] || 0) + 1; });

    var pills = '<nav class="section-pills" aria-label="Filter publications">' +
      '<button type="button" class="active" data-filter="all">All (' + entries.length + ')</button>' +
      GROUPS.filter(function (g) { return counts[g.id]; }).map(function (g) {
        return '<button type="button" data-filter="' + g.id + '">' + g.title + ' (' + counts[g.id] + ')</button>';
      }).join('') + '</nav>';

    var html = GROUPS.map(function (g) {
      var list = entries.filter(function (e) { return e.group === g.id; });
      if (!list.length) return '';
      return '<section class="section pub-group" data-group="' + g.id + '">' +
        '<h3><i class="fas ' + g.icon + '"></i> ' + g.title + '</h3>' +
        list.map(renderEntry).join('') + '</section>';
    }).join('');
    return pills + html;
  }

  function renderEntry(e) {
    var where = clean(e.booktitle || e.journal || '');
    if (e.pages) where += ', pp. ' + clean(e.pages);
    if (e.year) where += ', ' + esc(e.year);
    if (e.note) where += ' &middot; ' + clean(e.note);
    var links = [];
    if (e.url) links.push('<a href="' + esc(e.url) + '" target="_blank" rel="noopener"><i class="fas fa-file-pdf"></i> Paper</a>');
    if (e.doi) links.push('<a href="https://doi.org/' + esc(e.doi) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-external-link-alt"></i> DOI</a>');
    if (e.code) links.push('<a href="' + esc(e.code) + '" target="_blank" rel="noopener"><i class="fab fa-github"></i> Code</a>');
    links.push('<details class="bibtex"><summary><i class="fas fa-quote-right"></i> BibTeX</summary><pre>' + esc(publicBib(e._raw)) + '</pre></details>');
    return '<div class="pub-item">' +
      (e.abbr ? '<div class="pub-venue">' + clean(e.abbr) + '</div>' : '') +
      '<div class="pub-title">' + clean(e.title || '') + '</div>' +
      '<div class="pub-meta">' + authors(e.author || '') + '</div>' +
      '<div class="pub-where">' + where + '</div>' +
      (e.tldr ? '<p class="pub-tldr">' + clean(e.tldr) + '</p>' : '') +
      '<div class="pub-links">' + links.join('') + '</div></div>';
  }

  function setupPubFilter(root) {
    var btns = root.querySelectorAll('[data-filter]');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        btns.forEach(function (x) { x.classList.toggle('active', x === b); });
        root.querySelectorAll('.pub-group').forEach(function (g) {
          g.hidden = f !== 'all' && g.getAttribute('data-group') !== f;
        });
      });
    });
  }
})();
