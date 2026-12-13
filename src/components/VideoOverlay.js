import { OverlayDialog } from './OverlayDialog.js';

function words(label = '') {
  return label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function VideoOverlay({ projects, onProjectChange, onRequestClose }) {
  const allIds = projects.map((_, index) => index);
  let sequence = allIds;
  let activeIndex = -1;
  let video;
  let loadingTimer;
  let generation = 0;

  const overlay = document.createElement('div');
  overlay.id = 'project-dialog';
  overlay.className = 'video-overlay';
  overlay.innerHTML = `
    <article class="video-overlay__panel" role="dialog" aria-modal="true" aria-labelledby="project-title" tabindex="-1">
      <div class="video-overlay__topbar">
        <div class="video-overlay__meta">
          <h2 id="project-title" aria-live="polite"></h2>
          <p class="video-overlay__caption"></p>
        </div>
        <button class="video-overlay__close" type="button" aria-label="Fermer le projet">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="video-overlay__player-shell">
        <div class="video-overlay__loading" role="status" hidden></div>
        <div class="video-overlay__player"></div>
      </div>
      <div class="video-overlay__details" hidden></div>
      <div class="video-overlay__footer">
        <div class="video-overlay__media-controls" role="group" aria-label="Vidéos du projet" hidden></div>
        <div class="video-overlay__sequence" role="group" aria-label="Navigation entre les projets">
          <button class="video-overlay__nav video-overlay__nav--prev" type="button" aria-label="Projet précédent">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <span class="video-overlay__position" aria-live="polite"></span>
          <button class="video-overlay__nav video-overlay__nav--next" type="button" aria-label="Projet suivant">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
    </article>
  `;

  const panel = overlay.querySelector('.video-overlay__panel');
  const player = overlay.querySelector('.video-overlay__player');
  const title = overlay.querySelector('#project-title');
  const caption = overlay.querySelector('.video-overlay__caption');
  const closeButton = overlay.querySelector('.video-overlay__close');
  const position = overlay.querySelector('.video-overlay__position');
  const details = overlay.querySelector('.video-overlay__details');
  const prevButton = overlay.querySelector('.video-overlay__nav--prev');
  const nextButton = overlay.querySelector('.video-overlay__nav--next');
  const loading = overlay.querySelector('.video-overlay__loading');
  const mediaControls = overlay.querySelector('.video-overlay__media-controls');

  function clearLoading() {
    window.clearTimeout(loadingTimer);
    loading.hidden = true;
    loading.textContent = '';
  }

  function unloadMedia() {
    clearLoading();
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video = undefined;
    }
    player.replaceChildren();
  }

  function releaseAfterExit() {
    const closingGeneration = ++generation;
    clearLoading();
    video?.pause();
    const animations = overlay.getAnimations?.() ?? [];
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (closingGeneration === generation && !dialog.isOpen()) unloadMedia();
    });
  }

  function showUnavailable(project, mediaIndex, version) {
    if (version !== generation) return;

    const hadFocus = video && video === document.activeElement;
    unloadMedia();
    const fallback = document.createElement('div');
    fallback.className = 'video-overlay__media-fallback video-overlay__empty';
    const poster = document.createElement('img');
    poster.src = project.thumbnail;
    poster.alt = '';
    const status = document.createElement('div');
    status.className = 'video-overlay__media-status';
    status.innerHTML = '<p role="status">La vidéo n’a pas pu être chargée.</p><button class="video-retry" type="button">Réessayer</button>';
    fallback.append(poster, status);
    player.append(fallback);

    const retry = status.querySelector('button');
    retry.addEventListener('click', () => {
      renderMedia(project, mediaIndex, true);
      (video ?? closeButton).focus({ preventScroll: true });
    });
    if (hadFocus) retry.focus({ preventScroll: true });
  }

  function getSources(project) {
    if (project.videoUrls?.length) return project.videoUrls;
    return project.videoUrl ? [project.videoUrl] : [];
  }

  function renderMedia(project, mediaIndex, autoplay) {
    const version = ++generation;
    unloadMedia();
    const url = getSources(project)[mediaIndex];
    if (!url) {
      showUnavailable(project, mediaIndex, version);
      return;
    }

    const playerVideo = document.createElement('video');
    playerVideo.controls = true;
    playerVideo.playsInline = true;
    playerVideo.preload = 'metadata';
    playerVideo.poster = project.thumbnail;
    playerVideo.setAttribute('aria-label', mediaIndex ? `${project.title} — Vidéo ${mediaIndex + 1}` : project.title);

    loadingTimer = window.setTimeout(() => {
      if (version !== generation) return;
      loading.textContent = 'Chargement';
      loading.hidden = false;
    }, 350);

    const stopLoading = () => {
      if (version === generation) clearLoading();
    };
    playerVideo.addEventListener('loadedmetadata', () => {
      if (version === generation && playerVideo.videoHeight) {
        playerVideo.style.setProperty('--video-ratio', String(playerVideo.videoWidth / playerVideo.videoHeight));
      }
      stopLoading();
    });
    playerVideo.addEventListener('playing', stopLoading);
    playerVideo.addEventListener('error', () => showUnavailable(project, mediaIndex, version), { once: true });

    video = playerVideo;
    playerVideo.src = url;
    player.append(playerVideo);
    if (autoplay && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      playerVideo.play().catch(stopLoading);
    }

    [...mediaControls.children].forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === mediaIndex));
    });
  }

  function renderProject() {
    const project = projects[activeIndex];
    const sources = getSources(project);
    const category = words(project.category);
    const hasDistinctCategory = category && !` ${words(project.role)} `.includes(` ${category} `);
    title.textContent = project.title;
    caption.textContent = [project.client, project.role, hasDistinctCategory && project.category, project.year]
      .filter(Boolean).join(' · ');
    position.textContent = `${sequence.indexOf(activeIndex) + 1} / ${sequence.length}`;

    details.replaceChildren();
    [project.description, project.credits].flat().filter(item => typeof item === 'string' && item.trim()).forEach(item => {
      const paragraph = document.createElement('p');
      paragraph.textContent = item;
      details.append(paragraph);
    });
    details.hidden = !details.childElementCount;

    mediaControls.replaceChildren();
    mediaControls.hidden = sources.length < 2;
    if (sources.length > 1) {
      sources.forEach((_, mediaIndex) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'video-overlay__media-tab';
        button.textContent = `Vidéo ${mediaIndex + 1}`;
        button.addEventListener('click', () => {
          if (button.getAttribute('aria-pressed') !== 'true') renderMedia(project, mediaIndex, true);
        });
        mediaControls.append(button);
      });
    }
    renderMedia(project, 0, true);
    onProjectChange?.(activeIndex);
  }

  function move(direction) {
    if (sequence.length < 2) return;
    const current = sequence.indexOf(activeIndex);
    activeIndex = sequence[(current + direction + sequence.length) % sequence.length];
    renderProject();
  }

  function handleKeydown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest('video, input, select, textarea, [role="slider"]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
    if (event.key === ' ' && video && !event.target.closest('button, a')) {
      event.preventDefault();
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    }
  }

  const dialog = OverlayDialog({
    element: overlay,
    panel,
    closeButton,
    onRequestClose,
    onClose: releaseAfterExit,
    onKeydown: handleKeydown,
  });

  function open(project, index, trigger, selectedProjects = projects) {
    if (projects[index] !== project) index = projects.indexOf(project);
    if (index < 0) return;
    sequence = selectedProjects.map(item => projects.indexOf(item)).filter(item => item >= 0);
    if (!sequence.includes(index)) sequence = allIds;
    prevButton.disabled = nextButton.disabled = sequence.length < 2;
    const wasOpen = dialog.isOpen();
    dialog.open(trigger);
    if (wasOpen && activeIndex === index) return;
    activeIndex = index;
    renderProject();
  }

  prevButton.addEventListener('click', () => move(-1));
  nextButton.addEventListener('click', () => move(1));

  return { ...dialog, open };
}
