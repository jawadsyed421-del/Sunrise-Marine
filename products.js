/* Sunrise Marine — products page: nav, reveal-on-scroll and category filter.
   (The home page's main.js also runs the hero scene, which this page doesn't have.) */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const nav = $('#nav');
  $('#burger').addEventListener('click', () => nav.classList.toggle('open'));
  $$('#navLinks a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));

  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, sib = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.transitionDelay = `${(Math.max(0, sib.indexOf(el)) % 4) * 80}ms`;
    el.classList.add('in'); io.unobserve(el);
  }), { threshold: .12, rootMargin: '0px 0px -30px 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  // Category filter; links like products.html?cat=light open a category directly.
  const chips = $$('#prodChips .chip'), cards = $$('#prodGrid .pcard');
  function show(k) {
    if (!chips.some(c => c.dataset.cat === k)) k = 'all';
    chips.forEach(c => { c.classList.toggle('on', c.dataset.cat === k); c.setAttribute('aria-selected', c.dataset.cat === k); });
    cards.forEach(p => {
      const on = k === 'all' || p.dataset.cat === k;
      p.classList.toggle('hide', !on);
      if (on) p.classList.add('in');
    });
  }
  chips.forEach(c => c.addEventListener('click', () => {
    show(c.dataset.cat);
    const u = new URL(location.href);
    if (c.dataset.cat === 'all') u.searchParams.delete('cat'); else u.searchParams.set('cat', c.dataset.cat);
    history.replaceState(null, '', u);
  }));
  show(new URLSearchParams(location.search).get('cat') || 'all');

  $('#yr').textContent = new Date().getFullYear();
})();
