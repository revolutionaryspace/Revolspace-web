(() => {
  // Fill these in to switch on WhatsApp buttons and direct form delivery
  const CONFIG = {
    whatsapp: '917276314768',     // country code + number, digits only, e.g. 91XXXXXXXXXX
    formEndpoint: 'https://api.web3forms.com/submit'  // URL from a form backend that accepts a JSON POST
  };
  const EMAIL = 'revolspace.in@gmail.com';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  // Mobile menu
  const menu = $('.menu');
  const links = $('#links');
  const isOpen = () => links.classList.contains('open');
  const setMenu = open => {
    links.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
  };
  menu.addEventListener('click', () => setMenu(!isOpen()));
  document.addEventListener('click', e => {
    if (isOpen() && (e.target.closest('#links a') || !e.target.closest('.nav'))) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen()) { setMenu(false); menu.focus(); }
  });
  // Close when keyboard focus leaves the header
  $('.nav').addEventListener('focusout', e => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMenu(false);
  });
  matchMedia('(min-width: 981px)').addEventListener?.('change', () => setMenu(false));

  // One open FAQ at a time (for browsers without <details name>)
  const items = $$('.list details');
  items.forEach(item => item.addEventListener('toggle', () => {
    if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
  }));

  // Service and plan links preselect the form
  $$('[data-s],[data-plan]').forEach(a => a.addEventListener('click', () => {
    if (a.dataset.s) $('#f-type').value = a.dataset.s;
    if (a.dataset.plan) $('#f-plan').value = a.dataset.plan;
  }));

  if (CONFIG.whatsapp) $$('[data-wa]').forEach(a => {
    a.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent('Hi REVOLSPACE.IN, I would like a website.')}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.hidden = false;
  });

  // Current section in the navigation
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      const current = `#${target.dataset.nav || target.id}`;
      $$('a:not(.btn)', links).forEach(a => a.hash === current
        ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
    }), { rootMargin: '-40% 0px -59% 0px' });
    $$('main > section').forEach(section => spy.observe(section));
  }

  // Subtle entrance for content further down the page
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const reveal = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.replace('wait', 'in');
      // Remove the animation class so it cannot override hover movement
      target.addEventListener('animationend', e => { if (e.target === target) target.classList.remove('in'); });
      reveal.unobserve(target);
    }), { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('wait');
      reveal.observe(el);
    });
  }

  // Enquiry form
  const form = $('#brief');
  const send = $('#send');
  const status = $('#status');
  const label = CONFIG.formEndpoint ? 'Send enquiry' : 'Open email draft';
  send.textContent = label;
  form.noValidate = true;

  const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const isPhone = v => /^\+?[\d\s()-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, ''));
  const rules = {
    name: v => v ? '' : 'Enter your name.',
    contact: v => isEmail(v) || isPhone(v) ? '' : 'Enter a phone number or an email address.',
    about: v => v ? '' : 'Tell us a little about your project.'
  };

  const check = name => {
    const field = form.elements[name];
    const error = $(`#${name}-error`);
    const message = rules[name](field.value.trim());
    error.textContent = message;
    error.hidden = !message;
    field.setAttribute('aria-invalid', Boolean(message));
    if (message) field.setAttribute('aria-describedby', error.id);
    else field.removeAttribute('aria-describedby');
    return !message;
  };

  // Once a field has been flagged, re-check it as the visitor types
  form.addEventListener('input', ({ target }) => {
    if (target.getAttribute('aria-invalid') === 'true') check(target.name);
    status.textContent = '';
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const invalid = Object.keys(rules).filter(name => !check(name));
    if (invalid.length) {
      status.textContent = 'Please correct the highlighted fields.';
      form.elements[invalid[0]].focus();
      return;
    }
    const d = Object.fromEntries(new FormData(form));

    if (!CONFIG.formEndpoint) {
      const body = `Name: ${d.name}\nContact: ${d.contact}\nService: ${d.type}\nPlan: ${d.plan}\n\n${d.about}`;
      location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`${d.type}: enquiry from ${d.name}`)}&body=${encodeURIComponent(body)}`;
      status.textContent = `Nothing has been sent yet. Press send in the email draft to reach us. If no draft opened, email ${EMAIL}.`;
      return;
    }

    send.disabled = true;
    send.textContent = 'Sending…';
    status.textContent = '';
    try {
      const response = await fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: '5686f385-2788-4bc5-96e7-49017afad588', subject: `${d.type}: enquiry from ${d.name}`, ...d }),
        signal: AbortSignal.timeout?.(15000)
      });
      if (!response.ok) throw new Error(response.status);
      form.reset();
      status.textContent = 'Enquiry sent.';
    } catch {
      status.textContent = `The enquiry did not send. Please try again or email ${EMAIL}.`;
    }
    send.disabled = false;
    send.textContent = label;
  });
})();
// Header background on scroll, and the larger project preview
(() => {
  const nav = document.querySelector('.nav');
  const shade = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', shade, { passive: true });
  shade();
  const viewer = document.getElementById('viewer');
  document.querySelectorAll('button.view').forEach(button => button.addEventListener('click', () => {
    viewer.lastElementChild.replaceChildren(button.parentElement.querySelector('.mini').cloneNode(true));
    viewer.showModal();
  }));
  viewer.addEventListener('click', e => {
    if (e.target === viewer || e.target.closest('.btn')) viewer.close();
  });
})();
// Fit live demo previews to their cards
document.querySelectorAll('.frame').forEach(frame => new ResizeObserver(() => {
  frame.firstElementChild.style.transform = `scale(${frame.clientWidth / 1200})`;
}).observe(frame));
// Copy the feature list once so the moving strip can loop
const strip = document.querySelector('.value .track ul');
if (strip) {
  const copy = strip.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  strip.after(copy);
}
// Payment terms modal
(() => {
  const modal = document.getElementById('pay');
  const opener = document.getElementById('pay-open');
  if (!modal || !opener || !modal.showModal) return;
  opener.hidden = false;

  const close = () => {
    if (!modal.open || modal.classList.contains('closing')) return;
    modal.classList.add('closing');
    // Resolves at once when there is no animation (reduced motion)
    Promise.allSettled(modal.getAnimations().map(a => a.finished)).then(() => modal.close());
  };
  opener.addEventListener('click', () => {
    modal.showModal();
    modal.querySelector('.pay-body').scrollTop = 0;
  });
  modal.querySelector('.pay-x').addEventListener('click', close);
  // Escape
  modal.addEventListener('cancel', e => { e.preventDefault(); close(); });
  // Outside click: the press must start and end on the backdrop
  let pressedOutside = false;
  modal.addEventListener('pointerdown', e => { pressedOutside = e.target === modal; });
  modal.addEventListener('click', e => { if (pressedOutside && e.target === modal) close(); });
  modal.addEventListener('close', () => {
    modal.classList.remove('closing');
    opener.focus({ preventScroll: true });
  });
})();
// Hero cursor glow (eases towards the pointer) and card fan-out
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = document.querySelector('.hero');
  if (hero && !still) {
    let x = innerWidth / 2, y = innerHeight * .4, tx = x, ty = y, frame = 0;
    const draw = () => {
      x += (tx - x) * .06;
      y += (ty - y) * .06;
      hero.style.setProperty('--mx', `${x}px`);
      hero.style.setProperty('--my', `${y}px`);
      frame = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(draw) : 0;
    };
    const move = e => {
      const box = hero.getBoundingClientRect();
      tx = e.clientX - box.left;
      ty = e.clientY - box.top;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    hero.addEventListener('pointermove', move);
    hero.addEventListener('pointerdown', move);
  }
  // Scroll-linked motion: hero text drifts away, cards open gradually
  const fan = document.querySelector('.fan');
  if (!still && hero && fan) {
    const clamp = v => Math.min(1, Math.max(0, v));
    let p = 0, h = 0, id = 0;
    const tick = () => {
      const tp = clamp((innerHeight - fan.getBoundingClientRect().top) / (innerHeight * .8));
      const th = clamp(scrollY / (hero.offsetHeight * .8));
      p += (tp - p) * .1;
      h += (th - h) * .14;
      fan.style.setProperty('--p', p.toFixed(4));
      hero.style.setProperty('--h', h.toFixed(4));
      id = Math.abs(tp - p) + Math.abs(th - h) > .001 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!id) id = requestAnimationFrame(tick); };
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    wake();
  }
})();
// Smooth scrolling, showcase tilt and staggered entrances
(() => {
  document.querySelectorAll('.services li').forEach((li, i) => li.style.setProperty('--n', i));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const groups = [
    ['.head h2, .head p, .about h2', ''],
    ['.services li', 'zoom'], ['.plan', 'zoom'],
    ['.why-title', 'left'],
    ['.why li:not(.why-title)', 'right'],
    ['.hosting, .every, .support, .cols > *', '']
  ];
  const seen = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add('on');
    seen.unobserve(el);
    // Hand the element back to its own hover styles once it has arrived
    setTimeout(() => el.classList.remove('fx', 'on', 'left', 'right', 'zoom'), 1800);
  }), { rootMargin: '0px 0px -6% 0px' });
  groups.forEach(([selector, kind]) => document.querySelectorAll(selector).forEach(el => {
    el.style.setProperty('--w', `${[...el.parentElement.children].indexOf(el) % 4 * .1}s`);
    el.classList.add('fx');
    if (kind) el.classList.add(kind);
    seen.observe(el);
  }));

  // About text lights up word by word, and a progress line follows the page
  const words = [];
  document.querySelectorAll('.about p').forEach(p => {
    if (p.children.length) return;
    const parts = p.textContent.trim().split(/\s+/).map(w => Object.assign(document.createElement('span'), { className: 'word', textContent: w }));
    p.replaceChildren(...parts.flatMap(s => [s, ' ']));
    words.push(...parts);
  });
  const bar = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'progress' }));
  let queued = false;
  const follow = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const about = document.getElementById('about').getBoundingClientRect();
    const near = about.bottom > 0 && about.top < innerHeight;
    const lit = near ? words.map(w => w.getBoundingClientRect().top < innerHeight * .82) : [];
    bar.style.setProperty('--p', scrollY / Math.max(1, max));
    lit.forEach((on, i) => words[i].classList.toggle('lit', on));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });
  follow();
  if (!window.Lenis) return;
  const lenis = new Lenis({ lerp: .12, prevent: el => el.tagName === 'TEXTAREA' && el.scrollHeight > el.clientHeight });
  const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  document.querySelectorAll('a[href^="#"]:not(.skip)').forEach(a => a.addEventListener('click', e => {
    const target = a.hash && document.querySelector(a.hash);
    if (!target) return;
    e.preventDefault();
    history.pushState(null, '', a.hash);
    lenis.scrollTo(target, { offset: -72 });
  }));
})();

// Intro can be tapped away
document.querySelector('.intro')?.addEventListener('click', e => e.currentTarget.classList.add('skip-intro'));

// Selected work moves sideways while the page scrolls
(() => {
  const work = document.getElementById('work');
  const wrap = work?.querySelector('.wrap');
  const cards = work ? [...work.querySelectorAll('.case')] : [];
  if (!cards.length) return;
  const rail = document.createElement('div');
  rail.className = 'rail';
  cards[0].before(rail);
  rail.append(...cards);
  const fits = matchMedia('(min-width: 800px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)');
  const move = () => {
    if (!fits.matches) return;
    const box = work.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (72 - box.top) / (box.height - wrap.offsetHeight)));
    const from = innerWidth * .6, to = (innerWidth - rail.offsetWidth) / 2;
    rail.style.setProperty('--x', `${from + (to - from) * Math.min(1, p / .8)}px`);
  };
  const set = () => { work.classList.toggle('side', fits.matches); move(); };
  fits.addEventListener('change', set);
  addEventListener('scroll', move, { passive: true });
  addEventListener('resize', move);
  set();
})();

// Pricing tilt and the big footer word
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.plan').forEach(card => {
    card.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 7}deg`);
      card.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * 7}deg`);
    });
    card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
  });
})();

// Process and FAQ play when they scroll into view
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const watch = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    target.classList.add('go');
    watch.unobserve(target);
  }), { threshold: .15 });
  document.querySelectorAll('.steps, #faq .list').forEach(group => {
    [...group.children].forEach((item, i) => item.style.setProperty('--n', i));
    group.classList.add('armed');
    watch.observe(group);
  });
})();

// Home section starfield: small lime stars that drift and twinkle
(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'stars';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  hero.prepend(canvas);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const text = hero.querySelectorAll('h1, .hero-in p, .actions');
  // Positions are fractions of the hero, so a resize keeps the same sky
  const stars = Array.from({ length: 110 }, () => {
    const depth = Math.random() ** 1.5; // mostly small, distant stars
    return {
      x: Math.random(), y: Math.random(), depth,
      r: .6 + depth * .9,                  // 1px to 3px across
      a: .45 + depth * .4 + Math.random() * .15,
      twinkle: Math.random() < .18 ? 6.28 / (4 + Math.random() * 4) : 0,
      phase: Math.random() * 6.28
    };
  });
  let w = 0, h = 0, count = 0, quiet = [], frame = 0, last = 0, time = 0, visible = true;

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#b7f000';
    for (let i = 0; i < count; i++) {
      const s = stars[i];
      const x = (s.x * w + time * (1.2 + s.depth * 2)) % w;
      const y = (s.y * h + time * (.3 + s.depth * .6)) % h;
      let alpha = s.a;
      if (s.twinkle && !calm.matches) alpha *= .65 + .35 * Math.sin(time * s.twinkle + s.phase);
      // Dim stars that pass behind the heading, paragraph and buttons
      if (quiet.some(q => x > q.left && x < q.right && y > q.top && y < q.bottom)) alpha *= .22;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, 6.2832);
      ctx.fill();
    }
  };

  const loop = now => {
    frame = requestAnimationFrame(loop);
    if (now - last < 32) return; // about 30 frames a second is enough
    time += Math.min(now - last, 100) / 1000;
    last = now;
    draw();
  };

  const run = () => {
    const move = visible && !calm.matches;
    if (move && !frame) frame = requestAnimationFrame(loop);
    if (!move && frame) { cancelAnimationFrame(frame); frame = 0; }
  };

  const size = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = hero.clientWidth;
    h = hero.clientHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const small = w <= 640;
    count = Math.min(small ? 36 : 110, Math.round(w * h / (small ? 15000 : 11000)));
    const box = hero.getBoundingClientRect();
    quiet = [...text].map(el => {
      const r = el.getBoundingClientRect();
      return { left: r.left - box.left - 16, right: r.right - box.left + 16, top: r.top - box.top - 32, bottom: r.bottom - box.top + 32 };
    });
    draw();
  };

  if ('ResizeObserver' in window) {
    const watch = new ResizeObserver(size);
    [hero, ...text].forEach(el => watch.observe(el));
  } else addEventListener('resize', size);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(list => { visible = list[list.length - 1].isIntersecting; run(); }).observe(hero);
  }
  calm.addEventListener?.('change', () => { run(); draw(); });
  size();
  run();
})();
