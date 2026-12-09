/* Sunrise Marine — enquiry cart.
   Customers add products with quantities, then send one WhatsApp message
   to the shop that lists every item with a link to its photo. */
(() => {
  const PHONE = '919820519116';
  const OWNER = 'Hatim Bhai';
  const KEY = 'sm-cart-v1';
  // Photos must be reachable by the owner's phone: use this site's own address
  // once it is hosted, and the public GitHub copy while previewing locally.
  const PUBLIC_BASE = 'https://raw.githubusercontent.com/jawadsyed421-del/Sunrise-Marine/main/';
  const MAX_QTY = 999;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- catalogue, read from the product cards ---------- */
  const catalog = {};
  $$('#prodGrid .pcard').forEach(card => {
    const img = $('img', card);
    catalog[card.dataset.id] = {
      id: card.dataset.id,
      name: $('h3', card).textContent.trim(),
      cat: $('.pcard-body span', card).textContent.trim(),
      img: img.getAttribute('src'),
      card,
    };
  });

  /* ---------- state ---------- */
  let cart = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const [id, q] of Object.entries(saved)) if (catalog[id] && q > 0) cart[id] = Math.min(MAX_QTY, q | 0);
  } catch (e) { cart = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} };
  const totalQty = () => Object.values(cart).reduce((a, b) => a + b, 0);
  const lines = () => Object.keys(cart).length;

  function setQty(id, q) {
    q = Math.max(0, Math.min(MAX_QTY, Math.round(Number(q) || 0)));
    if (q) cart[id] = q; else delete cart[id];
    save(); render();
  }

  /* ---------- UI ---------- */
  const drawer = $('#cart'), scrim = $('#cartScrim'), list = $('#cartList'),
        empty = $('#cartEmpty'), foot = $('#cartFoot'), openBtn = $('#cartOpen'),
        nameIn = $('#cartName'), noteIn = $('#cartNote'), shareBtn = $('#cartShare'),
        toastEl = $('#cartToast');

  nameIn.value = localStorage.getItem(KEY + '-name') || '';
  nameIn.addEventListener('input', () => localStorage.setItem(KEY + '-name', nameIn.value));

  const stepper = (id, q) => `
    <div class="qty" data-id="${id}">
      <button type="button" data-step="-1" aria-label="Less">&minus;</button>
      <input type="number" min="0" max="${MAX_QTY}" inputmode="numeric" value="${q}" aria-label="Quantity" />
      <button type="button" data-step="1" aria-label="More">+</button>
    </div>`;

  function renderCard(p) {
    const act = $('.pcard-act', p.card), q = cart[p.id] || 0;
    p.card.classList.toggle('incart', q > 0);
    const has = !!$('.qty', act);
    if (q && has) { const inp = $('input', act); if (document.activeElement !== inp) inp.value = q; return; }
    if (!q && !has) return;
    act.innerHTML = q ? stepper(p.id, q) : '<button class="add-btn" type="button">Add to cart</button>';
  }

  function render() {
    Object.values(catalog).forEach(renderCard);
    const n = totalQty();
    $$('[data-count]').forEach(el => { el.textContent = n; });
    openBtn.classList.toggle('has', n > 0);
    openBtn.setAttribute('aria-label', `Open cart, ${n} item${n === 1 ? '' : 's'}`);
    const ids = Object.keys(cart);
    empty.style.display = ids.length ? 'none' : 'block';
    foot.classList.toggle('empty', !ids.length);
    // keep a focused quantity box in the drawer intact while typing
    const focused = document.activeElement && list.contains(document.activeElement) ? document.activeElement.closest('.qty')?.dataset.id : null;
    if (focused && cart[focused] && ids.length === list.children.length) return;
    list.innerHTML = ids.map(id => {
      const p = catalog[id];
      return `<li class="cart-item">
        <img src="${p.img}" alt="" />
        <div><small>${p.cat}</small><h4>${p.name}</h4>${stepper(id, cart[id])}</div>
        <button class="cart-rm" type="button" data-rm="${id}">Remove</button>
      </li>`;
    }).join('');
  }

  let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  function openCart() {
    scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('show'));
    drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cart-lock');
    setTimeout(() => $('#cartClose').focus(), 50);
  }
  function closeCart() {
    scrim.classList.remove('show'); setTimeout(() => { scrim.hidden = true; }, 350);
    drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('cart-lock');
  }

  /* ---------- events (delegated) ---------- */
  document.addEventListener('click', e => {
    const add = e.target.closest('.add-btn');
    if (add) {
      const card = add.closest('.pcard');
      setQty(card.dataset.id, 1);
      openBtn.classList.remove('bump'); void openBtn.offsetWidth; openBtn.classList.add('bump');
      toast(`Added: ${catalog[card.dataset.id].name}`);
      return;
    }
    const step = e.target.closest('[data-step]');
    if (step) {
      const id = step.closest('.qty').dataset.id;
      setQty(id, (cart[id] || 0) + Number(step.dataset.step));
      return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) { setQty(rm.dataset.rm, 0); return; }
    if (e.target.closest('[data-close]')) closeCart();
  });
  document.addEventListener('change', e => {
    const box = e.target.closest('.qty input');
    if (box) setQty(box.closest('.qty').dataset.id, box.value);
  });
  document.addEventListener('input', e => {
    const box = e.target.closest('.qty input');
    if (box && box.value !== '' && Number(box.value) > 0) setQty(box.closest('.qty').dataset.id, box.value);
  });

  openBtn.addEventListener('click', openCart);
  $('#cartClose').addEventListener('click', closeCart);
  scrim.addEventListener('click', closeCart);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('open')) closeCart(); });
  $('#cartClear').addEventListener('click', () => { if (confirm('Remove everything from the cart?')) { cart = {}; save(); render(); } });

  /* ---------- the WhatsApp message ---------- */
  function photoBase() {
    const local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) || location.protocol === 'file:';
    return local ? PUBLIC_BASE : new URL('.', location.href).href;
  }
  function message(withLinks = true) {
    const name = nameIn.value.trim(), note = noteIn.value.trim(), base = photoBase();
    const out = [`Hi ${OWNER}, ${name ? `I am ${name}. ` : ''}I want these products from Sunrise Marine. What is the price?`, ''];
    Object.keys(cart).forEach((id, i) => {
      const p = catalog[id];
      out.push(`${i + 1}. *${p.name}*`, `   Qty: ${cart[id]}`);
      if (withLinks) out.push(`   Photo: ${base}${p.img}`);
      out.push('');
    });
    out.push(`Total: ${lines()} product${lines() === 1 ? '' : 's'}, ${totalQty()} pcs`);
    if (note) out.push('', `Note: ${note}`);
    return out.join('\n');
  }

  $('#cartSend').addEventListener('click', () => {
    if (!lines()) return;
    window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(message())}`, '_blank', 'noopener');
  });

  // On phones that can share files, send the real pictures too (the user picks the chat).
  const canShareFiles = !!(navigator.canShare && navigator.share) &&
    (() => { try { return navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] }); } catch (e) { return false; } })();
  if (canShareFiles) shareBtn.hidden = false;
  shareBtn.addEventListener('click', async () => {
    if (!lines()) return;
    shareBtn.disabled = true; shareBtn.textContent = 'Preparing photos…';
    try {
      const files = await Promise.all(Object.keys(cart).map(async id => {
        const blob = await (await fetch(catalog[id].img)).blob();
        return new File([blob], `${id}.webp`, { type: blob.type || 'image/webp' });
      }));
      const data = { files, text: message(false) + `\n\n(Please send to ${OWNER}: +91 98205 19116)` };
      if (navigator.canShare(data)) await navigator.share(data);
      else await navigator.share({ text: message() });
    } catch (e) { /* user cancelled */ }
    shareBtn.disabled = false; shareBtn.textContent = 'Share with photos';
  });

  render();
})();
