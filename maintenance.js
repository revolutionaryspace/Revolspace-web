// Revolink / "Chat in community" par click karne par "Under Maintenance" popup dikhata hai.
// Revolink wapas chalu karna ho to neeche UNDER_MAINTENANCE ko false kar do.
(() => {
  const UNDER_MAINTENANCE = true;
  if (!UNDER_MAINTENANCE) return;

  const style = document.createElement('style');
  style.textContent = `
    /* Revolspace.css ka "* { margin:0 }" dialog ki auto-centering hata deta hai, isliye yahan khud center kiya hai */
    .mt-modal { position:fixed; inset:0; margin:auto; width:min(calc(100vw - 40px), 360px); height:fit-content;
      padding:36px 28px 28px; border:1px solid #e4e4e7; border-radius:12px;
      background:#fff; color:#0d0d0f; text-align:center;
      font-family:Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow:0 20px 50px rgba(0,0,0,.35); }
    .mt-modal::backdrop { background:rgba(0,0,0,.65); }
    .mt-modal[open] { animation:mt-in .18s ease-out; }
    @keyframes mt-in { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }

    .mt-modal h2 { margin:0; font-size:1.3rem; font-weight:600; letter-spacing:-.01em; line-height:1.3; color:#0d0d0f; }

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
  dlg.innerHTML = `
    <h2 id="mt-title">Coming Soon</h2>
    <button class="mt-close" type="button">Close</button>
  `;
  document.body.appendChild(dlg);

  const root = document.documentElement;
  const close = () => dlg.close();
  dlg.querySelector('.mt-close').addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });   // bahar click karne par band
  dlg.addEventListener('close', () => root.classList.remove('mt-lock'));     // Esc se band ho tab bhi scroll wapas

  // Revolink.html ke har link (nav, "Chat in community" button, footer) ko rok do
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || !/Revolink\.html/i.test(a.getAttribute('href'))) return;
    e.preventDefault();
    if (!dlg.open) { root.classList.add('mt-lock'); dlg.showModal(); }
  });
})();