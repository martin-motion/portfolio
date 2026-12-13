import { Hero } from './Hero.js';

export function Header() {
  const element = document.createElement('header');
  element.className = 'site-header';
  element.innerHTML = `
    <a class="skip-link" href="#main">Aller aux projets</a>
    <nav class="site-nav" aria-label="Navigation principale">
      <a href="/" data-nav-view="selection" data-route-link="selection">Accueil</a>
      <a href="/portfolio" data-nav-view="portfolio" data-route-link="portfolio">Projets</a>
      <a href="#about" data-about-link aria-expanded="false" aria-controls="about-dialog">À propos</a>
    </nav>
  `;

  const masthead = Hero();
  const introTitle = masthead.querySelector('.studio-intro__title');
  element.querySelector('.site-nav').before(masthead);
  const aboutLink = element.querySelector('[data-about-link]');
  const routes = [...element.querySelectorAll('[data-nav-view]')];
  const background = [element.querySelector('.skip-link'), masthead, ...routes];

  return {
    element,
    aboutLink,
    update(view, modal, aboutUrl) {
      for (const link of routes) {
        if (link.dataset.navView === view) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      if (view === 'selection') {
        introTitle.setAttribute('role', 'heading');
        introTitle.setAttribute('aria-level', '1');
      } else {
        introTitle.removeAttribute('role');
        introTitle.removeAttribute('aria-level');
      }
      for (const item of background) item.inert = Boolean(modal);
      aboutLink.href = aboutUrl;
      aboutLink.inert = modal === 'project';
      aboutLink.setAttribute('aria-expanded', String(modal === 'about'));
    },
  };
}
