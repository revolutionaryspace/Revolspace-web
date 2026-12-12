// Kuch links par click karne par "Coming Soon" popup dikhata hai (page khulta nahi).
//   Revolink.html     -> "Coming Soon"
//   InfinityLab.html  -> "Projects Coming Soon" (Explore Lab button, nav aur footer ke links)
// Jab Revolink chalu ho jaye to REVOLINK_COMING_SOON ko false kar do.
// Jab Infinity Lab ke projects ready ho jayen to INFINITY_LAB_COMING_SOON ko false kar do.
(() => {
  const REVOLINK_COMING_SOON = true;
  const INFINITY_LAB_COMING_SOON = true;

  // har target ka: kaunsa link roka jaye, popup ka title aur text (text khali ho to sirf title dikhta hai)
  const TARGETS = [
    REVOLINK_COMING_SOON && {
      match: /Revolink\.html/i,
      title: 'Coming Soon',
      text: ''
    },
    INFINITY_LAB_COMING_SOON && {
      match: /InfinityLab\.html/i,
      title: 'Projects Coming Soon',
      text: 'Our first engineering projects are still in development. Nothing is ready to showcase yet, but new work will be published in Infinity Lab very soon.'
    }
  ].filter(Boolean);
  if (!TARGETS.length) return;

  const style = document.createElement('style');
  style.textContent = `
    /* Revolspace.css ka "* { margin:0 }" dialog ki auto-centering hata deta hai, isliye yahan khud center kiya hai */
    .mt-modal { position:fixed; inset:0; margin:auto; width:min(calc(100vw - 40px), 400px); height:fit-content;
      padding:36px 28px 28px; border:1px solid #e4e4e7; border-radius:12px;
      background:#fff; color:#0d0d0f; text-align:center;
      font-family:Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow:0 20px 50px rgba(0,0,0,.35); }
    .mt-modal::backdrop { background:rgba(0,0,0,.65); }
    .mt-modal[open] { animation:mt-in .18s ease-out; }
    @keyframes mt-in { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }

    .mt-modal h2 { margin:0; font-size:1.3rem; font-weight:600; letter-spacing:-.01em; line-height:1.3; color:#0d0d0f; }
    .mt-modal p { margin:12px 0 0; font-size:.95rem; line-height:1.6; color:#52525b; }
    .mt-modal p:empty { display:none; }

    .mt-close { margin-top:26px; min-width:120px; height:40px; padding:0 24px; border:0; border-radius:8px;
      background:#0d0d0f; color:#fff; font:500 .92rem Inter, system-ui, -apple-system, "Segoe UI", sans-serif; cursor:pointer; transition:background .15s; }
    .mt-close:hover { background:#2a2a2e; }
    .mt-close:focus-visible { outline:2px solid #0d0d0f; outline-offset:3px; }

    html.mt-lock { overflow:hidden; }
    @media (prefers-reduced-motion:reduce) { .mt-modal[open] { animation:none; } }
  `;
  document.head.appendChild(style);

  const dlg = document.createElement('dialog');
  dlg.className = 'mt-modal';
  dlg.setAttribute('aria-labelledby', 'mt-title');
  dlg.setAttribute('aria-describedby', 'mt-text');
  dlg.innerHTML = `
    <h2 id="mt-title"></h2>
    <p id="mt-text"></p>
    <button class="mt-close" type="button">Close</button>
  `;
  document.body.appendChild(dlg);

  const root = document.documentElement;
  const titleEl = dlg.querySelector('#mt-title');
  const textEl = dlg.querySelector('#mt-text');
  const close = () => dlg.close();
  dlg.querySelector('.mt-close').addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });   // bahar click karne par band
  dlg.addEventListener('close', () => root.classList.remove('mt-lock'));     // Esc se band ho tab bhi scroll wapas

  // Jo page khud InfinityLab.html hai, wahan uske apne links par popup nahi aata
  const onLabPage = /InfinityLab\.html$/i.test(location.pathname);

  // roke gaye links (nav, buttons, footer) par click karne par popup dikhao
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const t = TARGETS.find(x => x.match.test(href));
    if (!t || (onLabPage && /InfinityLab\.html/i.test(href))) return;
    e.preventDefault();
    titleEl.textContent = t.title;
    textEl.textContent = t.text;
    if (!dlg.open) { root.classList.add('mt-lock'); dlg.showModal(); }
  });
})();
