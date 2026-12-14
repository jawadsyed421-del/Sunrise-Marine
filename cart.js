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

  /* ---------- catalogue ----------
     Every page carries the full product list (#catalogData), so the cart is the
     same on the home page (8 featured cards) and the products page (all 31). */
  const catalog = {};
  try {
    JSON.parse($('#catalogData').textContent).forEach(p => { catalog[p.id] = { ...p, card: null }; });
  } catch (e) { /* fall back to the cards on this page */ }
  $$('#prodGrid .pcard').forEach(card => {
    const id = card.dataset.id;
    catalog[id] = catalog[id] || {
      id,
      name: $('h3', card).textContent.trim(),
      cat: $('.pcard-body span', card).textContent.trim(),
      img: $('img', card).getAttribute('src'),
    };
    catalog[id].card = card;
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
        nameIn = $('#cartName'), noteIn = $('#cartNote'),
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
    if (!p.card) return;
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

  /* ---------- one picture of the whole order ----------
     A WhatsApp link cannot carry images, so on phones the order is sent through
     the phone's share sheet as a single picture (every product photo, name and
     quantity) together with the text. Elsewhere the text goes by WhatsApp link
     with a photo link under each product. */
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  function wrap(ctx, text, maxW) {
    const words = text.split(' '), out = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    out.push(line); return out.slice(0, 2);
  }
  async function orderPicture() {
    const ids = Object.keys(cart), cols = ids.length === 1 ? 1 : 2, T = 520, G = 24, P = 40, HEAD = 190, CAP = 118;
    const rows = Math.ceil(ids.length / cols), W = P * 2 + cols * T + (cols - 1) * G, H = HEAD + rows * (T + CAP + G) + 90;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#06293a'); bg.addColorStop(1, '#031b27');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#8fe6f7'; x.font = '700 22px Montserrat, Arial, sans-serif'; x.fillText('SUNRISE MARINE · PRODUCT ENQUIRY', P, P + 22);
    x.fillStyle = '#fff'; x.font = '800 44px Montserrat, Arial, sans-serif';
    x.fillText(nameIn.value.trim() ? `From ${nameIn.value.trim()}` : 'New enquiry', P, P + 84);
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '500 24px Manrope, Arial, sans-serif';
    x.fillText(`${lines()} product${lines() === 1 ? '' : 's'} · ${totalQty()} pcs · ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`, P, P + 126);
    const imgs = await Promise.all(ids.map(id => loadImg(catalog[id].img)));
    ids.forEach((id, i) => {
      const cx = P + (i % cols) * (T + G), cy = HEAD + Math.floor(i / cols) * (T + CAP + G), p = catalog[id];
      x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(cx, cy, T, T + CAP);
      const im = imgs[i], s = Math.max(T / im.naturalWidth, T / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
      x.save(); x.beginPath(); x.rect(cx, cy, T, T); x.clip(); x.drawImage(im, cx + (T - w) / 2, cy + (T - h) / 2, w, h); x.restore();
      x.fillStyle = '#ffb547'; x.beginPath(); x.arc(cx + 44, cy + 44, 28, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#2a1600'; x.font = '800 26px Montserrat, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(String(i + 1), cx + 44, cy + 54); x.textAlign = 'left';
      x.fillStyle = '#fff'; x.font = '700 27px Montserrat, Arial, sans-serif';
      wrap(x, p.name, T - 40).forEach((l, k) => x.fillText(l, cx + 20, cy + T + 40 + k * 34));
      x.fillStyle = '#8fe6f7'; x.font = '800 26px Manrope, Arial, sans-serif'; x.fillText(`Qty: ${cart[id]}`, cx + 20, cy + T + CAP - 12);
    });
    x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '500 20px Manrope, Arial, sans-serif';
    x.fillText('Sunrise Marine · Ferry Wharf, Mazagaon, Mumbai · +91 98205 19116', P, H - 40);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    return new File([blob], 'sunrise-marine-enquiry.jpg', { type: 'image/jpeg' });
  }

  // Android: skip the share menu (it lets the phone pick WhatsApp Business) and open
  // the regular WhatsApp chat directly; the message carries a photo link per product.
  const canShareFiles = !/Android/i.test(navigator.userAgent) && !!(navigator.canShare && navigator.share) && matchMedia('(pointer:coarse)').matches &&
    (() => { try { return navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] }); } catch (e) { return false; } })();

  // Build the picture ahead of the tap: the share sheet must open straight after it.
  let picture = null, pictureFor = '';
  const signature = () => JSON.stringify([cart, nameIn.value.trim()]);
  function preparePicture() {
    if (!canShareFiles || !lines()) return;
    const sig = signature(); if (sig === pictureFor && picture) return;
    pictureFor = sig; picture = orderPicture().catch(() => null);
  }
  let prepT;
  const schedulePrepare = () => { clearTimeout(prepT); prepT = setTimeout(preparePicture, 250); };
  openBtn.addEventListener('click', schedulePrepare);
  nameIn.addEventListener('input', schedulePrepare);
  document.addEventListener('click', e => { if (e.target.closest('.add-btn,[data-step],[data-rm]')) schedulePrepare(); });

  const openWhatsApp = () => window.openWhatsApp
    ? window.openWhatsApp(PHONE, message())
    : window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(message())}`, '_blank', 'noopener');

  const sendBtn = $('#cartSend');
  sendBtn.addEventListener('click', async () => {
    if (!lines()) return;
    if (!canShareFiles) { openWhatsApp(); return; }
    preparePicture();
    sendBtn.disabled = true; sendBtn.textContent = 'Attaching photos…';
    try {
      const file = await picture;
      const text = `To: ${OWNER} (Sunrise Marine) +91 98205 19116\n\n` + message(false);
      if (file && navigator.canShare({ files: [file], text })) await navigator.share({ files: [file], text });
      else openWhatsApp();
    } catch (e) {
      if (e && e.name !== 'AbortError') openWhatsApp();
    }
    sendBtn.disabled = false; sendBtn.textContent = 'Send on WhatsApp';
  });
  if (canShareFiles) $('#cartHint').textContent = 'Your list goes as one picture with every product photo, name and quantity. Pick WhatsApp, then Hatim Bhai (+91 98205 19116).';

  render();
})();
