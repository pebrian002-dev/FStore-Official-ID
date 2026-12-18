(() => {
  'use strict';
  const base = location.pathname.startsWith('/FStore-Preview/') ? '/FStore-Preview' : '';
  const path = location.pathname.replace(/\/index\.html$/, '/');
  const isActive = (href) => href === base + '/' ? path === base + '/' : path.startsWith(href);
  const links = [
    ['Menu Utama'],
    [base + '/', '⌂', 'Kebijakan Garansi', 'Halaman utama FStore'],
    [base + '/toko/', '▣', 'Toko FStore', 'Produk akun media sosial'],
    [base + '/mail/', '✉', 'FStore Mail', 'Email sementara & inbox'],
    [base + '/2fa/', '◈', '2FA Authenticator', 'Kode keamanan 30 detik'],
    [base + '/decode/', '⌗', 'QR Decoder', 'Baca QR / migrasi 2FA'],
    [base + '/notes/', '✎', 'Notes', 'Catatan terenkripsi'],
    ['Bantuan & Sosial'],
    ['https://wa.me/6285133334542?text=Halo%20admin%20FStore%20Official', '◉', 'WhatsApp', '+62 851-3333-4542', true],
    ['https://x.com/F_StoreOfficial', '𝕏', 'Twitter / X', '@F_StoreOfficial', true],
    ['#', '◎', 'Instagram', 'Segera hadir', false, true],
    ['#', 'f', 'Facebook', 'Segera hadir', false, true],
  ];

  const backdrop = document.createElement('div');
  backdrop.className = 'fs-drawer-backdrop';
  const drawer = document.createElement('aside');
  drawer.className = 'fs-drawer';
  drawer.setAttribute('aria-label', 'Menu FStore');
  drawer.innerHTML = `
    <div class="fs-drawer-head">
      <div class="fs-drawer-brand">
        <img src="https://fstore.web.id/assets/logo-mail.svg" alt="Logo FStore">
        <div><b>FStore Official</b><small>Tools digital & toko akun</small></div>
        <button class="fs-drawer-close" type="button" aria-label="Tutup menu">×</button>
      </div>
    </div>
    <nav class="fs-drawer-nav">
      ${links.map((item) => {
        if (item.length === 1) return `<div class="fs-drawer-label">${item[0]}</div>`;
        const [href, icon, title, desc, external, disabled] = item;
        const cls = ['fs-drawer-link', isActive(href) ? 'fs-active' : '', disabled ? 'fs-disabled' : ''].join(' ');
        const attrs = disabled ? 'aria-disabled="true" tabindex="-1"' : external ? 'target="_blank" rel="noopener noreferrer"' : '';
        return `<a class="${cls}" href="${href}" ${attrs}><span class="fs-drawer-icon">${icon}</span><span>${title}<small>${desc}</small></span></a>`;
      }).join('')}
    </nav>
    <div class="fs-drawer-foot">© <span data-fs-year></span> FStore Official · Garansi 1×24 jam untuk login pertama.</div>`;

  const fab = document.createElement('button');
  fab.className = 'fs-menu-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Buka menu FStore');
  fab.setAttribute('aria-expanded', 'false');
  fab.innerHTML = '<span class="fs-burger"><span></span><span></span><span></span></span> Menu';

  const toast = document.createElement('div');
  toast.className = 'fs-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  let toastTimer;
  window.fsToast = (message) => {
    toast.textContent = message;
    toast.classList.add('fs-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('fs-show'), 2600);
  };

  const top = document.createElement('button');
  top.className = 'fs-top';
  top.type = 'button';
  top.setAttribute('aria-label', 'Kembali ke atas');
  top.textContent = '↑';
  top.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  document.body.append(backdrop, drawer, fab, toast, top);
  drawer.querySelector('[data-fs-year]').textContent = new Date().getFullYear();

  const setDrawer = (open) => {
    drawer.classList.toggle('fs-open', open);
    backdrop.classList.toggle('fs-open', open);
    fab.setAttribute('aria-expanded', String(open));
    fab.setAttribute('aria-label', open ? 'Tutup menu FStore' : 'Buka menu FStore');
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) drawer.querySelector('.fs-drawer-close').focus();
  };
  fab.addEventListener('click', () => setDrawer(!drawer.classList.contains('fs-open')));
  backdrop.addEventListener('click', () => setDrawer(false));
  drawer.querySelector('.fs-drawer-close').addEventListener('click', () => setDrawer(false));
  drawer.querySelectorAll('a:not(.fs-disabled)').forEach((a) => a.addEventListener('click', () => setDrawer(false)));
  drawer.querySelectorAll('.fs-disabled').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    window.fsToast('Akun resmi ini segera hadir.');
  }));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });
  addEventListener('scroll', () => top.classList.toggle('fs-show', scrollY > 650), { passive: true });

  // Reveal cards/sections as they enter the viewport.
  const revealTargets = document.querySelectorAll('main section, main .product-card, .fs-quick a, .fs-policy-card, .fs-hero');
  revealTargets.forEach((el, i) => {
    el.classList.add('fs-reveal');
    el.style.transitionDelay = `${Math.min(i % 6, 5) * 55}ms`;
  });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fs-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px' });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('fs-visible'));
  }

  // Store product search.
  if (path === '/toko/' || path.startsWith('/toko/produk-')) {
    const anchor = document.querySelector('#jelajahi') || document.querySelector('main');
    const cards = [...document.querySelectorAll('.product-card, main a[href*="produk-"]')];
    if (anchor && cards.length > 2) {
      const box = document.createElement('label');
      box.className = 'fs-product-search';
      box.innerHTML = '<input type="search" placeholder="Cari produk: Instagram, Twitter, TikTok..." aria-label="Cari produk"><span>Cari Produk</span>';
      anchor.parentNode.insertBefore(box, anchor);
      const input = box.querySelector('input');
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        let visible = 0;
        cards.forEach((card) => {
          const show = !q || card.textContent.toLowerCase().includes(q);
          card.classList.toggle('fs-hidden-by-search', !show);
          if (show) visible++;
        });
        if (q && visible === 0) window.fsToast('Produk tidak ditemukan. Coba kata kunci lain.');
      });
    }
  }

  // Friendly copy feedback for explicit copy buttons.
  document.querySelectorAll('button').forEach((button) => {
    const label = button.textContent.toLowerCase();
    if (label.includes('copy') || label.includes('salin')) {
      button.addEventListener('click', () => setTimeout(() => window.fsToast('Berhasil disalin.'), 80));
    }
  });

  // Keep footer years current where the old year is hard-coded.
  document.querySelectorAll('footer, .copyright').forEach((el) => {
    el.innerHTML = el.innerHTML.replace(/©\s*20\d{2}/g, `© ${new Date().getFullYear()}`);
  });
})();
