// The home page: app pictures as tabs, sections settling in, the phone menu, and the 3D shelf once there is time for it.
(() => {
  document.documentElement.classList.add('js');

  const tabs = [...document.querySelectorAll('.tour [role="tab"]')];
  const panel = document.getElementById('tour-panel');
  if (tabs.length && panel) {
    const img = panel.querySelector('img'), source = panel.querySelector('source'), link = panel.querySelector('.tour-go a');
    const show = (tab, focus) => {
      for (const other of tabs) {
        const on = other === tab;
        other.setAttribute('aria-selected', String(on));
        other.tabIndex = on ? 0 : -1;
      }
      panel.setAttribute('aria-labelledby', tab.id);
      source.srcset = `images/${tab.dataset.img}-phone.webp`;
      img.src = `images/${tab.dataset.img}.webp`;
      img.alt = tab.dataset.alt;
      link.href = tab.dataset.url;
      if (focus) tab.focus();
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => show(tab));
      tab.addEventListener('keydown', (event) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        show(tabs[(i + step + tabs.length) % tabs.length], true);
      });
    });
  }

  const menu = document.querySelector('.menu');
  if (menu) {
    menu.addEventListener('click', (event) => { if (event.target.closest('a')) menu.open = false; });
    document.addEventListener('click', (event) => { if (!menu.contains(event.target)) menu.open = false; });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
  }

  const rising = document.querySelectorAll('section > .wrap > *, .steps > .step');
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('in'); seen.unobserve(entry.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    rising.forEach((el) => { el.classList.add('rise'); seen.observe(el); });
  }

  // The shelf is 3D and heavier than the rest of the page, so it waits until everything else is in.
  const loadShelf = () => import('./shelf.js').catch(() => {});
  const later = () => ('requestIdleCallback' in window ? requestIdleCallback(loadShelf, { timeout: 1500 }) : setTimeout(loadShelf, 300));
  if (document.readyState === 'complete') later();
  else addEventListener('load', later);
})();
