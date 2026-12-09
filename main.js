(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- nav ---------------- */
  const nav = $('#nav');
  $('#burger').addEventListener('click', () => nav.classList.toggle('open'));
  $$('#navLinks a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));

  /* ---------------- hero scroll scene ---------------- */
  const hero = $('.hero');
  const htLeft = $('#htLeft'), htRight = $('#htRight'), eyebrow = $('#eyebrow');
  const boatWrap = $('#boatWrap'), boat = $('#boat'), wake = $('#wake');
  const waterTile = $('#waterTile'), caustic = $('#caustic');
  const heroFoot = $('#heroFoot'), phase2 = $('#phase2'), bar = $('#heroBar');
  const p2Lines = $$('.p2-line', phase2), p2Rest = [$('.p2-sub', phase2), $('.p2-cta', phase2)];


  /* ---------------- WebGL ocean: the photo's own water, gently alive ----------------
     The tile is real open water cut from the ship photo. The shader scrolls it with the
     ship's speed and adds a very small refraction wobble, so it reads as filmed water. */
  const PHOTO_BEAM = 177, TILE = [290, 600];      // ship beam and tile size in photo pixels
  const beamPx = () => boatWrap.offsetWidth / 5.9435;
  const ocean = (() => {
    const cv = $('#ocean');
    const gl = cv && cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    const fs = `precision highp float;
uniform vec2 uR;uniform vec2 uTile;uniform float uT;uniform float uOff;uniform sampler2D uTex;
void main(){
 vec2 fc=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y);
 vec2 uv=fc/uTile; uv.y-=uOff;
 float t=uT;
 vec2 d=vec2(sin(uv.y*13.+t*.8)+sin(uv.x*9.-t*.6),cos(uv.x*11.+t*.7)+cos(uv.y*15.-t*.5))*.0018;
 vec3 col=texture2D(uTex,uv+d).rgb;
 vec2 p=(gl_FragCoord.xy-.5*uR)/uR.y;
 float v=smoothstep(1.25,.25,length(p*vec2(.78,1.)));
 col*=mix(.62,1.03,v);
 col*=mix(.82,1.,smoothstep(0.,.32,1.-gl_FragCoord.y/uR.y+.0));
 gl_FragColor=vec4(col,1.);
}`;
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = k => gl.getUniformLocation(pr, k);
    const uR = U('uR'), uT = U('uT'), uOff = U('uOff'), uTile = U('uTile');
    let ready = false;
    const tex = gl.createTexture();
    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      ready = true;
      document.documentElement.classList.add('gl');
    };
    img.src = 'assets/water-tile.jpg';
    let k = 1;
    const size = () => {
      k = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.round(cv.clientWidth * k); cv.height = Math.round(cv.clientHeight * k);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    addEventListener('resize', size); size();
    let visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(cv);
    return (t, offPx) => {
      if (!visible || !ready) return;
      const s = beamPx() / PHOTO_BEAM;                 // same scale as the ship photo
      const tw = TILE[0] * s, th = TILE[1] * s;
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform2f(uTile, tw * k, th * k);
      gl.uniform1f(uT, t / 1000); gl.uniform1f(uOff, offPx / th);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  })();

  let target = 0, prog = 0, lastProg = 0, speed = 0, waterOffset = 0, mx = 0, my = 0, smx = 0, smy = 0;

  const readTarget = () => {
    const r = hero.getBoundingClientRect();
    const range = hero.offsetHeight - innerHeight;
    target = clamp(-r.top / range);
    nav.classList.toggle('scrolled', scrollY > 40);
  };
  addEventListener('scroll', readTarget, { passive: true });
  addEventListener('resize', readTarget);
  addEventListener('mousemove', e => {
    mx = e.clientX / innerWidth - .5;
    my = e.clientY / innerHeight - .5;
  });
  readTarget();

  const frame = t => {
    // smooth the scroll progress so the boat glides
    prog += (target - prog) * (reduced ? 1 : .085);
    if (Math.abs(target - prog) < .0001) prog = target;
    const dp = prog - lastProg;
    lastProg = prog;
    speed += (Math.min(1, Math.abs(dp) * 90) - speed) * .08;
    smx += (mx - smx) * .05; smy += (my - smy) * .05;

    const vw = innerWidth, vh = innerHeight;

    // 1) Title splits sideways
    const split = easeInOut(clamp(prog / .42));
    const slide = split * vw * .62;
    htLeft.style.transform = `translate3d(${-slide + smx * -14}px, ${smy * -8}px, 0)`;
    htRight.style.transform = `translate3d(${slide + smx * -14}px, ${smy * -8}px, 0)`;
    htLeft.style.opacity = htRight.style.opacity = 1 - split * .85;
    eyebrow.style.opacity = 1 - clamp(prog / .18);
    eyebrow.style.letterSpacing = `${.28 + split * .5}em`;

    // 2) Ship sails forward (up the screen) while the water slides past
    const travel = easeInOut(clamp((prog - .03) / .62));
    const dist = boatWrap.offsetTop + boatWrap.offsetHeight + 40;    // until the wake has left too
    const idle = reduced ? 0 : Math.sin(t / 1400) * 2;
    const sway = reduced ? 0 : Math.sin(t / 2100) * .18 + smx * .5;
    boatWrap.style.transform = `translate3d(-50%, ${-travel * dist + idle}px, 0) rotate(${sway}deg)`;

    // the real wake brightens a little while the ship is under way
    wake.style.opacity = clamp(.82 + speed * .5 + (travel > 0 && travel < 1 ? .1 : 0));

    // water flows downward = ship moving forward; slow current when still
    waterOffset += (reduced ? 0 : .22) + speed * 30;
    waterTile.style.transform = `translate3d(0, ${waterOffset % 558}px, 0)`;
    if (ocean) ocean(reduced ? 0 : t, waterOffset);

    // 3) Footer copy fades out
    const f = clamp(prog / .14);
    heroFoot.style.opacity = 1 - f;
    heroFoot.style.transform = `translateY(${f * 40}px)`;

    // 4) Second headline sweeps in from the sides once the boat has passed
    const a = easeOut(clamp((prog - .56) / .26));
    phase2.style.opacity = a > 0 ? 1 : 0;
    phase2.classList.toggle('on', a > .6);
    p2Lines.forEach(l => {
      const dir = +l.dataset.dir;
      l.style.transform = `translate3d(${(1 - a) * dir * vw * .45}px,0,0)`;
      l.style.opacity = a;
    });
    const b = easeOut(clamp((prog - .7) / .18));
    p2Rest.forEach(el => { el.style.opacity = b; el.style.transform = `translateY(${(1 - b) * 30}px)`; });

    bar.style.width = `${prog * 100}%`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  /* ---------------- reveal + counters ---------------- */
  const countUp = el => {
    const to = parseFloat(el.dataset.to), dec = +(el.dataset.dec || 0);
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const t0 = performance.now(), dur = 1600;
    const step = now => {
      const k = easeOut(clamp((now - t0) / dur));
      el.textContent = pre + (to * k).toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
      el.style.transitionDelay = `${Math.max(0, siblings.indexOf(el)) * 90}ms`;
      el.classList.add('in');
      $$('.count', el).concat(el.classList.contains('count') ? [el] : []).forEach(countUp);
      io.unobserve(el);
    });
  }, { threshold: .18, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------------- tilt cards ---------------- */
  $$('.tilt').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
    });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
  });

  /* ---------------- product filter ---------------- */
  const chips = $$('#prodChips .chip'), pcards = $$('#prodGrid .pcard');
  chips.forEach(chip => chip.addEventListener('click', () => {
    const k = chip.dataset.cat;
    chips.forEach(c => c.classList.toggle('on', c === chip));
    pcards.forEach(p => {
      const show = k === 'all' || p.dataset.cat === k;
      p.classList.toggle('hide', !show);
      if (show) p.classList.add('in');
    });
  }));

  /* ---------------- stock search ---------------- */
  const search = $('#stockSearch'), cards = $$('.stock-card'), none = $('#noResults');
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    let any = false;
    cards.forEach(c => {
      const titleHit = q && c.querySelector('h3').textContent.toLowerCase().includes(q);
      let hits = 0;
      $$('li', c).forEach(li => {
        const hit = !q || titleHit || li.textContent.toLowerCase().includes(q);
        li.classList.toggle('hide', !hit);
        li.classList.toggle('hit', !!q && hit && !titleHit);
        if (hit) hits++;
      });
      c.classList.toggle('hide', hits === 0);
      if (hits) any = true;
    });
    none.style.display = any ? 'none' : 'block';
  });

  /* ---------------- open-now (Mumbai time) ---------------- */
  const now = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000);
  const d = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
  const open = mins >= 660 && mins < (d === 0 ? 780 : 1200);
  ['#openNow', '#openNow2'].forEach(id => {
    const el = $(id);
    el.classList.add(open ? 'is-open' : 'is-closed');
    el.querySelector('span').textContent = open
      ? `Open now · closes ${d === 0 ? '1:00 PM' : '8:00 PM'}`
      : 'Closed now · opens 11:00 AM';
  });
  const today = $(`#hoursTable tr[data-d="${d}"]`);
  if (today) today.classList.add('today');

  $('#yr').textContent = new Date().getFullYear();
})();
