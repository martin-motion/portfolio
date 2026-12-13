export function Hero() {
  const element = document.createElement('div');
  element.className = 'studio-masthead';
  element.innerHTML = `
    <a class="studio-masthead__logo" href="/" data-route-link="selection" aria-label="Martin Motion, accueil">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="/assets/logo/martinmotion-header-still.webp">
        <img src="/assets/logo/martinmotion-header-loop.webp" width="288" height="288" alt="" decoding="async">
      </picture>
    </a>
    <div class="studio-intro">
      <p class="studio-intro__title">Direction Artistique | Motion Design | Ai Artist</p>
      <p class="studio-intro__description">Concepteur d’expériences visuelles et cinématographiques.</p>
    </div>
  `;
  return element;
}
