// ===== REVOLINK DEMO (front-end only: refresh karne par posts reset ho jaate hain, theme yaad rehta hai) =====
(() => {
  const GLOBAL = 'Global discussion';
  const PROJECTS_CAT = 'Innovation and Inventions';

  // Topic groups. Members ke numbers demo ke liye hain; asli server lagne par wahan se aayenge.
  const GROUPS = [
    { name: 'Physics and Space', icon: 'planet', desc: 'Astronomy, cosmology and fundamental physics.' },
    { name: 'Aerospace Engineering', icon: 'rocket', desc: 'Rockets, satellites, aircraft and propulsion.' },
    { name: 'Artificial Intelligence', icon: 'spark', desc: 'Machine learning, models and applied AI.' },
    { name: 'Robotics', icon: 'robot', desc: 'Mechanisms, control and autonomous systems.' },
    { name: 'Electronics and Semiconductors', icon: 'chip', desc: 'Circuits, RF, embedded systems and chips.' },
    { name: 'Mechanical Engineering', icon: 'gear', desc: 'Design, materials, machines and manufacturing.' },
    { name: 'Computer Science', icon: 'code', desc: 'Algorithms, systems and software.' },
    { name: 'Biotechnology', icon: 'dna', desc: 'Genetics, bioengineering and medicine.' },
    { name: 'Scientific Research', icon: 'flask', desc: 'Methods, papers and open questions.' },
    { name: 'Future Technologies', icon: 'globe', desc: 'Emerging tech and what comes next.' },
    { name: PROJECTS_CAT, icon: 'bulb', desc: 'Ideas, prototypes and people to build with.' }
  ];
  const CATS = GROUPS.map(g => g.name);
  const POPULAR = ['Aerospace Engineering', 'Robotics', 'Artificial Intelligence', 'Electronics and Semiconductors'];

  const newDraft = () => ({ text: '', media: [], cat: GLOBAL });
  const st = { view: 'home', cat: GLOBAL, q: '', user: null, accounts: [], notifs: 3, joined: new Set(), liked: new Set(), posts: [], nextId: 0, draft: newDraft() };
  const $ = id => document.getElementById(id);
  const toastEl = $('toast');
  const authDlg = $('auth'), aboutDlg = $('about'), settingsDlg = $('settings'), helpDlg = $('help');

  // ----- helpers -----
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const initials = n => n.replace(/^Dr\.\s*/, '').split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase() || '?';
  const avatar = n => `<span class="rl-av" aria-hidden="true">${esc(initials(n))}</span>`;
  const age = m => m < 1 ? 'now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.floor(m / 60) + 'h ago' : Math.floor(m / 1440) + 'd ago';
  const fmt = n => n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
  const members = g => st.joined.has(g.name) ? '1 member' : 'No members yet';

  const IC = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    groups: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    projects: '<path d="M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7"/>',
    members: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14c3 0 6 1.5 6 5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 0 0 4 0"/>',
    reply: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    repost: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
    like: '<path d="M12 20.5s-7.5-4.6-9-9.4C2 7.9 4 5 7 5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3 0 5 2.9 4 6.1-1.5 4.8-9 9.4-9 9.4z"/>',
    save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    share: '<path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    explore: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
    community: '<circle cx="12" cy="8" r="3"/><path d="M6 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5"/><circle cx="4.5" cy="10" r="2"/><path d="M1 19c0-2.6 1.6-4 3.5-4"/><circle cx="19.5" cy="10" r="2"/><path d="M23 19c0-2.6-1.6-4-3.5-4"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    planet: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-24 12 12)"/>',
    rocket: '<path d="M12 2c3 2 5 6 5 10l-2 3H9l-2-3c0-4 2-8 5-10zM9 15l-3 4M15 15l3 4M12 9v.01"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    robot: '<rect x="5" y="8" width="14" height="10" rx="2"/><path d="M12 4v4"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
    dna: '<path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12M8.5 7h7M8.5 17h7"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 10a1.5 1.5 0 0 0 1.3 2h11.4A1.5 1.5 0 0 0 19 19l-5-10V3M7.5 15h9"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3z"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'
  };
  const svg = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
  const tile = g => `<span class="rl-tile">${svg(g.icon)}</span>`;
  const gOf = name => GROUPS.find(g => g.name === name);

  const toast = msg => {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => toastEl.classList.remove('show'), 2600);
  };

  // ===== INTRO (logo animation) =====
  const splash = $('splash');
  const endSplash = () => { document.body.classList.add('rl-skip'); splash?.remove(); };
  if (splash) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) endSplash();
    else {
      splash.addEventListener('click', endSplash);
      addEventListener('keydown', endSplash, { once: true });
      setTimeout(endSplash, 3700);
    }
  }

  // ===== THEME (white / black) =====
  const root = document.documentElement;
  const renderThemeBtns = () => {
    const dark = root.dataset.theme !== 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(b => {
      b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      b.innerHTML = svg(dark ? 'sun' : 'moon');
    });
    $('theme-meta').content = dark ? '#000000' : '#f1f3f6';
  };
  const setTheme = t => {
    root.dataset.theme = t;
    try { localStorage.setItem('rl-theme', t); } catch (e) { /* private mode: theme sirf is visit ke liye */ }
    renderThemeBtns();
  };

  // ===== NAV, TOPICS, ACCOUNT, RIGHT RAIL =====
  const NAV = [
    { id: 'home', label: 'Home', short: 'Home', icon: 'home' },
    { id: 'explore', label: 'Explore', short: 'Explore', icon: 'explore' },
    { id: 'post', label: 'Post', short: 'Post', icon: 'plus', action: 'compose' },
    { id: 'groups', label: 'Communities', short: 'Community', icon: 'community' },
    { id: 'profile', label: 'Profile', short: 'Profile', icon: 'profile' }
  ];
  const renderNav = () => {
    const item = (n, short) => `<button class="rl-nitem" type="button" ${n.action ? 'data-compose' : `data-view="${n.id}"`} aria-current="${st.view === n.id || (n.id === 'groups' && st.view === 'group')}">${svg(n.icon)}<span>${short ? n.short : n.label}</span></button>`;
    $('nav').innerHTML = NAV.map(n => item(n, false)).join('');
    $('tabbar').innerHTML = NAV.map(n => item(n, true)).join('');
  };
  const renderAcct = () => {
    const u = st.user;
    $('acct').innerHTML = u
      ? `<button class="rl-avbtn" type="button" data-acct-toggle aria-label="Account menu" aria-haspopup="true">${avatar(u.name)}</button>
         <div class="rl-menu" id="menu" hidden><div class="rl-menu-user"><strong>${esc(u.name)}</strong><small>@${esc(u.handle)}</small></div><button type="button" data-view="profile">Profile</button><button type="button" data-switch-account>Switch account</button><button type="button" data-open-settings>Settings</button><button type="button" data-signout>Sign out</button></div>`
      : `<button class="rl-btn sm" type="button" data-open-auth="signin">Sign in</button>`;
  };

  const RULES = `<ul><li>Every discussion is public, so answers help everyone</li><li>There is no private messaging</li><li>Explain your reasoning and show your sources</li><li>Disagree with ideas, not people</li></ul>`;
  const renderRight = () => {
    const rows = POPULAR.map(name => {
      const g = gOf(name), on = st.joined.has(name);
      return `<div class="rl-group">${tile(g)}<div class="rl-row-main"><strong>${esc(name)}</strong><span>${members(g)}</span></div><button class="rl-btn ghost sm" type="button" data-join="${esc(name)}" aria-pressed="${on}">${on ? 'Joined' : 'Join'}</button></div>`;
    }).join('');
    $('right').innerHTML = `
      <div class="rl-card"><div class="rl-card-head"><h2>Popular Groups</h2><button class="rl-link" type="button" data-view="groups">See all</button></div>${rows}</div>
      <div class="rl-card"><h2 style="margin-bottom:6px">How we talk</h2>${RULES}</div>
      <div class="rl-card rl-cta-card"><h2>Turn your ideas into reality</h2><p>Join groups, share projects and find people who can help you build them.</p>
        ${st.user ? '<button class="rl-btn block" type="button" data-compose>Start a discussion</button>' : '<button class="rl-btn block" type="button" data-open-auth="apply">Apply to join</button>'}</div>`;
  };
  $('about-body').innerHTML = `
    <div class="rl-card"><h2 style="margin-bottom:6px">What is Revolink</h2><p>Revolink connects curious, knowledgeable and inventive minds around science, engineering, technology, research and innovation. It is not a general social network.</p></div>
    <div class="rl-card"><h2 style="margin-bottom:6px">Who can join</h2><ul><li>Scientists, engineers and researchers</li><li>Inventors, developers and builders</li><li>Science and engineering students</li><li>Anyone with real curiosity and the will to contribute</li></ul><p style="margin-top:8px">No degree or invention is required. Membership is by application.</p><button class="rl-btn block" type="button" data-open-auth="apply">Apply to join</button></div>
    <div class="rl-card"><h2 style="margin-bottom:6px">How we talk</h2>${RULES}</div>`;

  // ===== SETTINGS + HELP =====
  const renderSettings = () => {
    const dark = root.dataset.theme !== 'light', u = st.user;
    $('settings-body').innerHTML = `
      <div class="rl-card"><h2 style="margin-bottom:10px">Appearance</h2>
        <div style="display:flex;gap:10px">
          <button class="rl-btn ghost sm" type="button" data-set-theme="dark" aria-pressed="${dark}">Dark</button>
          <button class="rl-btn ghost sm" type="button" data-set-theme="light" aria-pressed="${!dark}">Light</button>
        </div></div>
      <div class="rl-card"><h2 style="margin-bottom:6px">Account</h2>
        ${u ? `<p>Signed in as <strong>${esc(u.name)}</strong> (@${esc(u.handle)}).</p><div style="margin-top:12px"><button class="rl-btn ghost sm" type="button" data-signout>Sign out</button></div>`
            : `<p>You are not signed in.</p><div style="margin-top:12px"><button class="rl-btn sm" type="button" data-open-auth="signin">Sign in</button></div>`}</div>
      <p class="rl-note">Demo mode: settings are not saved to a server. Theme is remembered on this device.</p>`;
  };
  $('help-body').innerHTML = `
    <div class="rl-card"><h2 style="margin-bottom:6px">How do I join?</h2><p>Membership is by application. Open Apply to join, tell us your field and what you want to explore or build, and the Revolink team will review it.</p><button class="rl-btn block" type="button" data-open-auth="apply" style="margin-top:12px">Apply to join</button></div>
    <div class="rl-card"><h2 style="margin-bottom:6px">How do I post?</h2><p>Sign in, tap Post in the menu, pick a community, write your question or idea, and add an image, video or link if it helps.</p></div>
    <div class="rl-card"><h2 style="margin-bottom:6px">How we talk</h2>${RULES}</div>
    <div class="rl-card"><h2 style="margin-bottom:6px">Contact support</h2><p>Support contact will be added here when Revolink goes live. In demo mode there is no inbox behind this page.</p></div>`;

  // ===== VIEWS =====
  const center = $('center');
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const joinBtn = name => { const on = st.joined.has(name); return `<button class="rl-btn ghost sm" type="button" data-join="${esc(name)}" aria-pressed="${on}">${on ? 'Joined' : 'Join'}</button>`; };
  const groupRow = g => `<div class="rl-row clickable" data-group="${esc(g.name)}" role="link" tabindex="0">${tile(g)}<div class="rl-row-main"><strong>${esc(g.name)}</strong><span>${esc(g.desc)}</span></div>${joinBtn(g.name)}</div>`;

  const postHTML = p => {
    const media = p.media.map(m => m.type === 'image'
      ? `<img class="rl-media" src="${m.url}" alt="Photo posted by ${esc(p.name)}">`
      : `<video class="rl-media" src="${m.url}" controls preload="metadata"></video>`).join('');
    const tag = gOf(p.cat) ? `<button class="rl-tag" type="button" data-group="${esc(p.cat)}">${esc(p.cat)}</button>` : `<span class="rl-tag">${esc(p.cat)}</span>`;
    const liked = st.liked.has(p.id);
    return `<article class="rl-post"><div class="rl-post-main">${avatar(p.name)}<div class="rl-post-body">
      <div class="rl-post-head"><strong>${esc(p.name)}</strong><span class="rl-handle">@${esc(p.handle)}</span><time>${age(Math.floor((Date.now() - p.ts) / 60000))}</time></div>
      ${p.text ? `<p class="rl-text">${esc(p.text)}</p>` : ''}${media}
      <div class="rl-tags">${tag}</div>
      <div class="rl-acts"><button class="rl-act" type="button" data-like="${p.id}" aria-pressed="${liked}" aria-label="Like">${svg('like')}<span>${p.likes || ''}</span></button></div>
    </div></div></article>`;
  };
  const feedHTML = (list, title, msg) => list.length
    ? `<div class="rl-feedcard">${list.map(postHTML).join('')}</div>`
    : `<div class="rl-feedcard"><div class="rl-empty"><strong>${title}</strong>${msg}</div></div>`;

  const searchResults = () => {
    const q = st.q.trim().toLowerCase();
    if (!q) return `<div class="rl-empty"><strong>Search Revolink</strong>Find posts and communities.</div>`;
    const gs = GROUPS.filter(g => (g.name + ' ' + g.desc).toLowerCase().includes(q));
    const ps = st.posts.filter(p => (p.text + ' ' + p.name + ' ' + p.handle + ' ' + p.cat).toLowerCase().includes(q));
    if (!gs.length && !ps.length) return `<div class="rl-empty"><strong>No results</strong>Nothing matched "${esc(st.q.trim())}".</div>`;
    return (gs.length ? `<h2 class="rl-sub">Communities</h2><div class="rl-feedcard">${gs.map(groupRow).join('')}</div>` : '')
         + (ps.length ? `<h2 class="rl-sub">Posts</h2><div class="rl-feedcard">${ps.map(postHTML).join('')}</div>` : '');
  };

  const composeHTML = () => {
    const d = st.draft, ok = d.text.trim() || d.media.length;
    const thumbs = d.media.map((m, i) => `<div class="rl-thumb">${m.type === 'image' ? `<img src="${m.url}" alt="Selected photo">` : `<video src="${m.url}" controls preload="metadata"></video>`}<button class="rl-x" type="button" data-remove="${i}" aria-label="Remove">${X}</button></div>`).join('');
    const opts = [GLOBAL, ...CATS].map(c => `<option value="${esc(c)}"${c === d.cat ? ' selected' : ''}>${esc(c)}</option>`).join('');
    return `<div class="rl-pagehead"><h1>New post</h1></div>
      <div class="rl-feedcard"><div class="rl-composer">
        <div class="rl-composer-row">${avatar(st.user.name)}<textarea id="c-text" maxlength="2000" style="min-height:120px" placeholder="What do you want to discuss or share?" aria-label="Post text">${esc(d.text)}</textarea></div>
        <div class="rl-thumbs">${thumbs}</div>
        <p class="rl-note rl-hint">Write something, add photos or a video, or combine them.</p>
        <div class="rl-composer-bar">
          <button class="rl-pill" type="button" data-pick="c-photo" aria-label="Add photos">${svg('image')}<span>Photo</span></button>
          <button class="rl-pill" type="button" data-pick="c-video" aria-label="Add a video">${svg('video')}<span>Video</span></button>
          <select class="rl-select" id="c-cat" aria-label="Community">${opts}</select>
          <span class="rl-chars" id="c-chars">${d.text.length}/2000</span>
          <button class="rl-btn" type="button" id="c-submit" data-submit-post${ok ? '' : ' disabled'}>Post</button>
        </div>
        <input type="file" id="c-photo" accept="image/*" multiple hidden>
        <input type="file" id="c-video" accept="video/*" hidden>
      </div></div>`;
  };

  const profileHTML = () => {
    const u = st.user;
    const accts = st.accounts.map(a => `<div class="rl-group">${avatar(a.name)}<div class="rl-row-main"><strong>${esc(a.name)}</strong><span>@${esc(a.handle)}</span></div>${a.handle === u.handle ? '<span class="rl-note">Current</span>' : `<button class="rl-btn ghost sm" type="button" data-switch="${esc(a.handle)}">Switch</button>`}</div>`).join('');
    return `<div class="rl-pagehead"><h1>Profile</h1></div>
      <div class="rl-card" style="margin-bottom:16px"><div class="rl-group">${avatar(u.name)}<div class="rl-row-main"><strong>${esc(u.name)}</strong><span>@${esc(u.handle)}</span></div></div></div>
      <div class="rl-card" style="margin-bottom:16px"><h2>Accounts</h2>${accts}<button class="rl-btn ghost block" type="button" data-add-account>Add another account</button></div>
      <div class="rl-card"><h2>Account</h2>
        <button class="rl-btn ghost block" type="button" data-open-settings>Settings</button>
        <button class="rl-btn ghost block" type="button" data-open-help>Help &amp; support</button>
        <button class="rl-btn block" type="button" data-signout>Sign out</button></div>`;
  };

  const renderCenter = () => {
    const v = st.view; let h = '';
    if (v === 'home') {
      h = `<div class="rl-pagehead"><h1>Home</h1></div>` + feedHTML(st.posts, 'No posts yet', 'Discussions from the community will appear here.');
    } else if (v === 'explore') {
      h = `<div class="rl-pagehead"><h1>Explore</h1></div>
        <div class="rl-searchwrap">${svg('explore')}<input class="rl-search" id="q" type="search" placeholder="Search posts and communities" value="${esc(st.q)}" autocomplete="off" aria-label="Search"></div>
        <div id="results">${searchResults()}</div>`;
    } else if (v === 'post' && st.user) {
      h = composeHTML();
    } else if (v === 'groups') {
      h = `<div class="rl-pagehead"><div><h1>Communities</h1><p>Pick a topic to see its discussions.</p></div></div><div class="rl-feedcard">${GROUPS.map(groupRow).join('')}</div>`;
    } else if (v === 'group' && gOf(st.cat)) {
      const g = gOf(st.cat);
      h = `<div class="rl-pagehead"><div><button class="rl-link" type="button" data-view="groups">&larr; Communities</button><h1>${esc(g.name)}</h1><p>${esc(g.desc)}</p></div>
        <div class="rl-actions-row">${joinBtn(g.name)}<button class="rl-btn sm" type="button" data-post-in="${esc(g.name)}">Post</button></div></div>`
        + feedHTML(st.posts.filter(p => p.cat === g.name), 'No posts here yet', 'Start the first discussion in this community.');
    } else if (v === 'profile' && st.user) {
      h = profileHTML();
    }
    center.innerHTML = h;
  };

  const refresh = () => { renderNav(); renderRight(); renderCenter(); };
  const setView = (v, arg) => {
    if ((v === 'profile' || v === 'post') && !st.user) return openAuth('signin');
    st.view = v;
    if (v === 'group') st.cat = arg;
    refresh();
    scrollTo({ top: 0, behavior: 'smooth' });
    if (v === 'explore') $('q')?.focus({ preventScroll: true });
  };
  const syncComposer = () => {
    const d = st.draft, b = $('c-submit'), c = $('c-chars');
    if (b) b.disabled = !(d.text.trim() || d.media.length);
    if (c) c.textContent = d.text.length + '/2000';
  };

  // ===== AUTH DIALOG =====
  const setTab = tab => {
    document.querySelectorAll('.rl-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    $('panel-signin').hidden = tab !== 'signin';
    $('panel-apply').hidden = tab !== 'apply';
  };
  const openAuth = (tab = 'signin', force = false) => {
    if (st.user && tab === 'signin' && !force) return;
    [aboutDlg, settingsDlg, helpDlg].forEach(d => d.open && d.close());
    setTab(tab);
    if (!authDlg.open) authDlg.showModal();
  };
  const signIn = (name, via) => {
    const handle = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'member';
    let acc = st.accounts.find(a => a.handle === handle);
    if (!acc) { acc = { name, handle }; st.accounts.push(acc); }
    st.user = acc;
    st.notifs = 3;
    authDlg.close();
    renderAcct(); refresh();
    toast('Signed in with ' + via + ' (demo)');
  };
  $('google-btn').addEventListener('click', () => signIn('Google Member', 'Google'));
  $('email-form').addEventListener('submit', e => {
    e.preventDefault();
    const mail = new FormData(e.target).get('email');
    const name = String(mail).split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
    signIn(name || 'Member', 'email');
    e.target.reset();
  });
  $('apply-field').innerHTML = '<option value="" disabled selected>Choose a field</option>' + CATS.map(c => `<option>${esc(c)}</option>`).join('');
  $('apply-form').addEventListener('submit', e => { e.preventDefault(); e.target.hidden = true; $('apply-done').hidden = false; });
  document.querySelectorAll('.rl-tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('auth-close').addEventListener('click', () => authDlg.close());
  [authDlg, aboutDlg, settingsDlg, helpDlg].forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  authDlg.addEventListener('close', () => { $('apply-form').hidden = false; $('apply-done').hidden = true; });

  // ===== CLICKS (event delegation) =====
  const compose = () => {
    if (!st.user) return openAuth('signin');
    setView('post');
  };
  const signOut = () => {
    if (!st.user) return;
    st.accounts = st.accounts.filter(a => a.handle !== st.user.handle);
    st.user = st.accounts[0] || null;
    if (!st.user && (st.view === 'profile' || st.view === 'post')) st.view = 'home';
    renderAcct(); refresh();
    if (settingsDlg.open) renderSettings();
    toast(st.user ? 'Signed out. Now using @' + st.user.handle : 'Signed out');
  };
  const needUser = fn => st.user ? fn() : openAuth('signin');

  document.addEventListener('click', e => {
    const t = e.target;
    if (!t.closest('.rl-acct')) $('menu')?.setAttribute('hidden', '');
    if (t.closest('[data-acct-toggle]')) { const m = $('menu'); return m.hidden = !m.hidden; }
    if (t.closest('.rl-menu button')) $('menu').hidden = true;
    const open = t.closest('[data-open-auth]');
    if (open) return openAuth(open.dataset.openAuth);
    if (t.closest('[data-open-about]')) return aboutDlg.showModal();
    if (t.closest('[data-open-settings]')) { renderSettings(); return settingsDlg.showModal(); }
    if (t.closest('[data-open-help]')) return helpDlg.showModal();
    const th = t.closest('[data-set-theme]');
    if (th) { setTheme(th.dataset.setTheme); return renderSettings(); }
    if (t.closest('[data-theme-toggle]')) return setTheme(root.dataset.theme === 'light' ? 'dark' : 'light');
    if (t.closest('[data-compose]')) return compose();
    if (t.closest('[data-signout]')) return signOut();
    if (t.closest('[data-switch-account]')) return st.accounts.length > 1 ? setView('profile') : openAuth('signin', true);
    if (t.closest('[data-add-account]')) return openAuth('signin', true);
    const sw = t.closest('[data-switch]');
    if (sw) {
      st.user = st.accounts.find(a => a.handle === sw.dataset.switch) || st.user;
      renderAcct(); refresh();
      return toast('Switched to @' + st.user.handle);
    }

    const lk = t.closest('[data-like]');
    if (lk) return needUser(() => {
      const p = st.posts.find(x => x.id === +lk.dataset.like);
      if (!p) return;
      if (st.liked.has(p.id)) { st.liked.delete(p.id); p.likes--; } else { st.liked.add(p.id); p.likes++; }
      lk.setAttribute('aria-pressed', st.liked.has(p.id));
      lk.querySelector('span').textContent = p.likes || '';
    });
    const pick = t.closest('[data-pick]');
    if (pick) return $(pick.dataset.pick).click();
    const rm = t.closest('[data-remove]');
    if (rm) {
      const [m] = st.draft.media.splice(+rm.dataset.remove, 1);
      if (m) URL.revokeObjectURL(m.url);
      return refresh();
    }
    if (t.closest('[data-submit-post]')) {
      const d = st.draft;
      if (!st.user || !(d.text.trim() || d.media.length)) return;
      st.posts.unshift({ id: ++st.nextId, name: st.user.name, handle: st.user.handle, ts: Date.now(), text: d.text.trim(), media: d.media, cat: d.cat, likes: 0 });
      st.draft = newDraft();
      toast('Posted');
      return setView('home');
    }
    const pin = t.closest('[data-post-in]');
    if (pin) { st.draft.cat = pin.dataset.postIn; return compose(); }

    const join = t.closest('[data-join]');
    if (join) return needUser(() => {
      const n = join.dataset.join;
      st.joined.has(n) ? st.joined.delete(n) : st.joined.add(n);
      refresh();
      toast(st.joined.has(n) ? 'Joined ' + n : 'Left ' + n);
    });

    const grp = t.closest('[data-group]');
    if (grp) return setView('group', grp.dataset.group);

    const view = t.closest('[data-view]');
    if (view) return setView(view.dataset.view);
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { st.q = t.value; $('results').innerHTML = searchResults(); }
    if (t.id === 'c-text') { st.draft.text = t.value; syncComposer(); }
  });
  document.addEventListener('change', e => {
    const t = e.target, d = st.draft;
    if (t.id === 'c-cat') { d.cat = t.value; return; }
    if (t.id === 'c-photo') {
      const files = [...t.files].filter(f => f.type.startsWith('image/'));
      const room = 4 - d.media.filter(m => m.type === 'image').length;
      if (files.length > room) toast('Up to 4 photos per post');
      files.slice(0, Math.max(room, 0)).forEach(f => d.media.push({ type: 'image', url: URL.createObjectURL(f) }));
      t.value = ''; refresh();
    }
    if (t.id === 'c-video') {
      const f = [...t.files].find(f => f.type.startsWith('video/'));
      if (f) {
        const old = d.media.findIndex(m => m.type === 'video');
        if (old > -1) URL.revokeObjectURL(d.media.splice(old, 1)[0].url);
        d.media.push({ type: 'video', url: URL.createObjectURL(f) });
      }
      t.value = ''; refresh();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches?.('[data-group][role="link"]')) e.target.click();
  });

  renderAcct();
  refresh();
  renderThemeBtns();
})();