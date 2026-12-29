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
        body: JSON.stringify({ access_key: '1b15ea22-c1f6-49bd-86af-45aff8c45430', subject: `${d.type}: enquiry from ${d.name}`, ...d }),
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
