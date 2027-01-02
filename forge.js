// Add the business's details here
const CONFIG = { formEndpoint: '', mapEmbed: '' };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Real photos: place a file with the data-photo name next to this page
$$('img[data-photo]').forEach(img => {
  const test = new Image();
  test.onload = () => { img.src = test.src; img.alt = img.alt.replace(' (placeholder artwork)', ''); };
  test.src = img.dataset.photo;
});

const top_ = $('.top'), nav = $('#nav'), menu = $('.menu');
const setMenu = open => {
  nav.classList.toggle('open', open);
  top_.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
};
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

const onScroll = () => {
  top_.classList.toggle('solid', scrollY > 40);
  $('.up').classList.toggle('show', scrollY > 700);
  if (!still && scrollY < innerHeight) $('.hero>img').style.transform = `translateY(${scrollY * -0.1}px)`;
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

const io = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
  if (isIntersecting) { target.classList.remove('wait'); io.unobserve(target); }
}));
if (!still) $$('.reveal').forEach(el => { el.classList.add('wait'); io.observe(el); });
const spy = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
  if (isIntersecting) $$('#nav a:not(.btn)').forEach(a => a.classList.toggle('on', a.hash === `#${target.id}`));
}), { rootMargin: '-45% 0px -54% 0px' });
$$('section[id]').forEach(s => spy.observe(s));

// Lightbox
const shots = $$('.shot'), box = $('#box');
let current = 0;
const show = i => {
  current = (i + shots.length) % shots.length;
  const img = shots[current].querySelector('img');
  box.querySelector('img').src = img.src;
  box.querySelector('img').alt = img.alt;
  $('#count').textContent = `${current + 1} / ${shots.length}`;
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

// Form
const form = $('#form'), status = $('#status');
const rules = {
  name: v => v ? '' : 'Enter your name.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email.',
  phone: v => /^\+?[\d\s-]{7,18}$/.test(v) ? '' : 'Enter a valid phone number.',
  message: v => v ? '' : 'Write a short message.'
};
const check = name => {
  const field = form.elements[name], error = rules[name](field.value.trim());
  field.setAttribute('aria-invalid', Boolean(error));
  field.nextElementSibling.textContent = error;
  return !error;
};
$$('[data-msg]').forEach(a => a.addEventListener('click', () => { form.elements.message.value = a.dataset.msg; }));
form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name); });
form.addEventListener('submit', async e => {
  e.preventDefault();
  const bad = Object.keys(rules).filter(n => !check(n));
  if (bad.length) { form.elements[bad[0]].focus(); status.textContent = 'Please correct the highlighted fields.'; return; }
  if (!CONFIG.formEndpoint) { status.textContent = 'This is a demo: your message has not been sent.'; return; }
  status.textContent = 'Sending…';
  try {
    const res = await fetch(CONFIG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    if (!res.ok) throw new Error(res.status);
    form.reset();
    status.textContent = 'Message sent.';
  } catch {
    status.textContent = 'Your message did not send. Please try again.';
  }
});

if (CONFIG.mapEmbed) {
  const frame = document.createElement('iframe');
  frame.src = CONFIG.mapEmbed;
  frame.title = 'Gym location';
  $('#map').replaceChildren(frame);
}

// Swipe between gallery images on touch screens
let startX = 0;
box.addEventListener('touchstart', e => { startX = e.changedTouches[0].clientX; }, { passive: true });
box.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - startX;
  if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
}, { passive: true });
