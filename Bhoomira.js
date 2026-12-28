// Fill these in with the business's real details
const CONFIG = {
  whatsapp: '',      // e.g. 91XXXXXXXXXX
  formEndpoint: '',  // URL that accepts a JSON POST
  mapLink: '',       // Google Maps link (Get directions)
  mapEmbed: ''       // Google Maps "Embed a map" src, verified location only
};
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const header = $('.top'), nav = $('#nav'), menu = $('.menu'), status = $('#status');

const setMenu = open => {
  nav.classList.toggle('open', open);
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
};
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

// Header state and hero parallax
const onScroll = () => {
  header.classList.toggle('solid', scrollY > 40);
  if (!still && scrollY < innerHeight) $('.frame img').style.transform = `translateY(${-scrollY * 0.08}px)`;
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Project slider
const slider = $('.slider');
const move = dir => slider.scrollBy({ left: dir * ($('.slide').offsetWidth + 32) });
$$('[data-slide]').forEach(b => b.addEventListener('click', () => move(+b.dataset.slide)));

// Plot information tabs
$$('[data-info]').forEach(tab => tab.addEventListener('click', () => {
  $$('[data-info]').forEach(t => t.setAttribute('aria-selected', t === tab));
  $('#info').textContent = tab.dataset.info;
}));

// Gallery lightbox
const shots = $$('.shot'), box = $('#box');
let current = 0;
const show = i => {
  current = (i + shots.length) % shots.length;
  const img = shots[current].querySelector('img');
  box.querySelector('img').src = img.src;
  box.querySelector('img').alt = img.alt;
  box.querySelector('p').textContent = shots[current].dataset.caption;
};
shots.forEach((s, i) => s.addEventListener('click', () => { show(i); box.showModal(); }));
box.addEventListener('click', e => {
  if (e.target === box || e.target.closest('[data-close]')) box.close();
  const step = e.target.closest('[data-step]');
  if (step) show(current + +step.dataset.step);
});
box.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') show(current - 1);
  if (e.key === 'ArrowRight') show(current + 1);
});

// Project preselect, WhatsApp, map
$$('[data-project]').forEach(a => a.addEventListener('click', () => { $('#project').value = a.dataset.project; }));
$$('[data-wa]').forEach(a => {
  if (CONFIG.whatsapp) {
    a.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent('Hello Bhumira Plots, I would like to enquire about a plot.')}`;
    a.target = '_blank';
    a.rel = 'noopener';
  } else a.addEventListener('click', () => { status.textContent = 'WhatsApp number has not been added yet.'; });
});
if (CONFIG.mapLink) $('#directions').href = CONFIG.mapLink;
if (CONFIG.mapEmbed) {
  const frame = document.createElement('iframe');
  frame.src = CONFIG.mapEmbed;
  frame.title = 'Project location map';
  frame.loading = 'lazy';
  $('#map').replaceChildren(frame);
}

// Enquiry form
const form = $('#form');
const rules = {
  name: v => v ? '' : 'Enter your name.',
  phone: v => /^\+?[\d\s-]+$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15 ? '' : 'Enter a valid phone number.'
};
const check = name => {
  const field = form.elements[name], message = rules[name](field.value.trim());
  field.setAttribute('aria-invalid', Boolean(message));
  field.nextElementSibling.textContent = message;
  return !message;
};
form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name); });
form.addEventListener('submit', async e => {
  e.preventDefault();
  const bad = Object.keys(rules).filter(n => !check(n));
  if (bad.length) { form.elements[bad[0]].focus(); return; }
  if (!CONFIG.formEndpoint) { status.textContent = 'Demo form: nothing has been sent.'; return; }
  status.textContent = 'Sending…';
  try {
    const res = await fetch(CONFIG.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    if (!res.ok) throw new Error(res.status);
    form.reset();
    status.textContent = 'Enquiry sent.';
  } catch {
    status.textContent = 'The enquiry did not send. Please try again.';
  }
});

// Reveal on scroll and active navigation
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) { target.classList.remove('wait'); io.unobserve(target); }
  }));
  if (!still) $$('.reveal').forEach(el => { el.classList.add('wait'); io.observe(el); });
  const spy = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) $$('#nav a').forEach(a => a.classList.toggle('active', a.hash === `#${target.id}`));
  }), { rootMargin: '-45% 0px -54% 0px' });
  $$('main > section[id]').forEach(s => spy.observe(s));
}