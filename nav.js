(function () {
  window.scrollAccordionBodyIntoView = (body, { reserveScrollSpaceIn } = {}) => {
    const initialScrollY = window.scrollY;
    requestAnimationFrame(() => {
      const rect = body.getBoundingClientRect();
      if (!rect.height) return;
      const revealTargetY = rect.top + window.scrollY + Math.min(rect.height, 120) + 20 - window.innerHeight;
      const targetScrollY = Math.max(initialScrollY + 250, revealTargetY);
      if (reserveScrollSpaceIn) {
        const maxScrollY = document.documentElement.scrollHeight - window.innerHeight;
        const existingSpace = Number.parseFloat(getComputedStyle(reserveScrollSpaceIn).getPropertyValue('--accordion-scroll-space')) || 0;
        const additionalSpace = Math.max(0, targetScrollY - maxScrollY);
        reserveScrollSpaceIn.style.setProperty('--accordion-scroll-space', `${existingSpace + additionalSpace}px`);
      }
      if (targetScrollY > window.scrollY) {
        window.scrollTo({
          top: targetScrollY,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
      }
    });
  };

  const NAV_ITEMS = [
    { href: 'index.html', label: 'Home' },
    { href: 'about.html', label: 'About' },
    { href: 'projects.html', label: 'Projects' },
    { href: 'publications.html', label: 'Publications' },
    { href: 'art.html', label: 'Art & Photography' },
    { href: 'sandbox.html', label: 'Sandbox' }
  ];

  // Detect current filename (strips trailing slash and optional .html)
  const rawSegment = window.location.pathname.replace(/\/$/, '').split('/').pop() || 'index.html';
  const currentFile = rawSegment.endsWith('.html') ? rawSegment : `${rawSegment}.html`;

  // Strip .html in the address bar on live HTTP/HTTPS without altering navigation links
  const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if (!isLocalHost && window.location.protocol.startsWith('http') && window.location.pathname.endsWith('.html')) {
    const cleanPath = window.location.pathname.replace(/index\.html$/, '').replace(/\.html$/, '');
    window.history.replaceState(null, '', cleanPath || '/');
  }

  const linksHtml = NAV_ITEMS.map(item => {
    const isActive = currentFile === item.href;
    return `<a href="${item.href}"${isActive ? ' class="active" aria-current="page"' : ''}>${item.label}</a>`;
  }).join('\n        ');

  const navMarkup = `
  <nav class="nav" aria-label="Primary">
    <div class="wrap nav-inner">
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-menu" aria-label="Toggle navigation">
        <span>Menu</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
      <div class="nav-links" id="primary-menu">
        ${linksHtml}
      </div>
      <div class="nav-right">
        <span class="nav-sep" aria-hidden="true"></span>
        <div class="nav-ext">
          <a href="https://github.com/ahmadjamil10" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.2.8-.5v-1.8c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.7.4-1.3.7-1.6-2.5-.3-5.2-1.3-5.2-5.6 0-1.2.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 5 18.3 5.3 18.3 5.3c.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.3-2.7 5.3-5.2 5.6.4.3.8 1 .8 2.1v3.1c0 .3.2.6.8.5 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z"/></svg>
          </a>
          <a href="https://orcid.org/0000-0002-2419-9451" target="_blank" rel="noopener noreferrer" aria-label="ORCID" title="ORCID">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4A9.6 9.6 0 1 0 21.6 12 9.6 9.6 0 0 0 12 2.4zM9 6.2a.86.86 0 1 1-.86.86A.85.85 0 0 1 9 6.2zm-.72 2.4h1.44v7.9H8.28zm3 0h3.06c2.9 0 4.18 2.08 4.18 3.95a3.96 3.96 0 0 1-4.16 3.95H11.3zm1.44 1.3v5.3h1.5a2.6 2.6 0 0 0 2.76-2.65 2.55 2.55 0 0 0-2.7-2.65z"/></svg>
          </a>
          <a href="https://scholar.google.com/citations?user=gerjCBQAAAAJ" target="_blank" rel="noopener noreferrer" aria-label="Google Scholar" title="Google Scholar">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L1 8l11 6 9-4.9V17h2V8L12 2zM5 13.2v3.3c0 1.9 3.1 3.5 7 3.5s7-1.6 7-3.5v-3.3l-7 3.8-7-3.8z"/></svg>
          </a>
          <a href="https://www.researchgate.net/profile/Ahmad-Jamil-9" target="_blank" rel="noopener noreferrer" aria-label="ResearchGate" title="ResearchGate">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 1.5h18A1.5 1.5 0 0 1 22.5 3v18a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 21V3A1.5 1.5 0 0 1 3 1.5zm4.5 4.8V18h2.6v-4.6h2.4l2.6 4.6h3l-3-5.1c1.6-.6 2.6-1.9 2.6-3.7 0-2.4-1.8-3.9-4.7-3.9H7.5zm2.6 2.1h2.7c1.4 0 2.2.7 2.2 1.8s-.8 1.8-2.2 1.8h-2.7V8.4z"/></svg>
          </a>
          <a href="https://www.linkedin.com/in/ahmad-jamil" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>
          </a>
          <a href="mailto:ahmadjamil472@gmail.com" aria-label="Email" title="Email">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
          </a>
        </div>
      </div>
    </div>
  </nav>`;

  const target = document.getElementById('site-nav');
  if (target) {
    target.outerHTML = navMarkup;
  }

  const navToggle = document.querySelector('.nav-toggle');
  const navMenu = document.getElementById('primary-menu');
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const open = navMenu.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
  }
})();


/* shared page boot: year stamp + scroll-reveal (moved out of each page) */
document.addEventListener('DOMContentLoaded', function () {
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
});
