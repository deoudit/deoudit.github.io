// Theme is applied by an inline script at the top of <body> to avoid a flash of the light theme.
function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  try { localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light'); } catch (e) {}
}

function toggleNav() {
  document.getElementById('navLinks').classList.toggle('open');
}

(function () {
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', function () {
    markActiveNav();
    addScrollChrome();
    setupCurveLegend();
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

  // ---------- Hero chart: highlight a model ----------
  function setupCurveLegend() {
    var svg = document.querySelector('.curve-svg');
    var chips = document.querySelectorAll('.curve-legend .chip');
    if (!svg || !chips.length) return;
    var pinned = null;

    function show(name) {
      svg.classList.toggle('has-focus', !!name);
      svg.querySelectorAll('.series').forEach(function (g) {
        g.classList.toggle('focus', g.getAttribute('data-series') === name);
      });
      chips.forEach(function (c) {
        c.setAttribute('aria-pressed', String(c.getAttribute('data-series') === pinned));
      });
    }
    chips.forEach(function (c) {
      var name = c.getAttribute('data-series');
      c.addEventListener('mouseenter', function () { if (!pinned) show(name); });
      c.addEventListener('mouseleave', function () { if (!pinned) show(null); });
      c.addEventListener('click', function () {
        pinned = pinned === name ? null : name;
        show(pinned);
      });
    });
    svg.querySelectorAll('.series').forEach(function (g) {
      var name = g.getAttribute('data-series');
      g.style.cursor = 'pointer';
      g.addEventListener('click', function () {
        pinned = pinned === name ? null : name;
        show(pinned);
      });
    });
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
