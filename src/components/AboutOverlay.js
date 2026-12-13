import { OverlayDialog } from './OverlayDialog.js';

export function AboutOverlay({ onRequestClose, getToggle } = {}) {
  const overlay = document.createElement('div');
  overlay.id = 'about-dialog';
  overlay.className = 'about-overlay';
  overlay.innerHTML = `
    <article class="about-overlay__panel" role="dialog" aria-modal="true" aria-labelledby="about-title" tabindex="-1">
      <button class="about-overlay__close" type="button" aria-label="Fermer À propos">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
      <div class="about-overlay__block about-overlay__intro">
        <div class="about-overlay__media">
          <img class="about-overlay__portrait" src="/assets/about/martin-portrait.png?v=20260718" alt="Portrait de Martin" width="1500" height="1500" loading="lazy" decoding="async" />
          <img class="about-overlay__signature" src="/assets/logo/martinmotion-logo-loop-alpha.webp?v=20260718" alt="" width="240" height="240" loading="lazy" decoding="async" />
        </div>
        <div class="about-overlay__heading">
          <p class="about-overlay__eyebrow">À propos</p>
          <h2 id="about-title">Martin Motion</h2>
        </div>
      </div>
      <div class="about-overlay__block about-overlay__content">
        <div class="about-overlay__presentation">
          <p>Concevoir des expériences uniques, guidées par un fil rouge narratif fort, pour façonner des univers visuels porteurs de sens et d’émotion.</p>
          <p>Directeur Artistique et Motion Designer indépendant, je développe une approche hybride, entre savoir-faire traditionnels, design de mouvement, direction visuelle et intelligence artificielle, pour donner vie à des projets et des films singuliers, à forte identité.</p>
        </div>
        <div class="about-overlay__grid">
          <div class="about-overlay__section">
            <h3>Expertise</h3>
            <ul>
              <li>Direction Artistique</li>
              <li>Motion Design</li>
              <li>IA &amp; VFX</li>
              <li>Montage &amp; Post-Production</li>
            </ul>
          </div>
          <div class="about-overlay__section">
            <h3>Stack Technique</h3>
            <ul class="about-overlay__tools">
              <li>After Effects</li>
              <li>Photoshop</li>
              <li>Illustrator</li>
              <li>Midjourney</li>
              <li>Kling</li>
              <li>Seedance</li>
              <li>Gemini</li>
              <li>Flux</li>
              <li>Premiere Pro</li>
            </ul>
          </div>
        </div>
      </div>
      <div class="about-overlay__block about-overlay__contact">
        <h3>Contact</h3>
        <p>Une idée, une rencontre, un projet.</p>
        <div class="about-overlay__links">
          <a href="mailto:martinbarbe09@gmail.com" class="about-contact-btn"><span>Parlons-en</span> <span aria-hidden="true">↗</span></a>
          <a href="https://www.instagram.com/martin.motion_/reels/" target="_blank" rel="noopener noreferrer" class="about-contact-btn"><span>Instagram</span> <span aria-hidden="true">↗</span></a>
        </div>
        <small class="about-overlay__copyright">Martin Motion © ${new Date().getFullYear()}</small>
      </div>
    </article>
  `;

  return OverlayDialog({
    element: overlay,
    panel: overlay.querySelector('.about-overlay__panel'),
    closeButton: overlay.querySelector('.about-overlay__close'),
    getToggle,
    onRequestClose,
  });
}
