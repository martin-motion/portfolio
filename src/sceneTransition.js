export function captureViewPosters(view, { requireLoaded = true } = {}) {
  const bounds = view.querySelector('.gallery__viewport, .project-archive__viewport')?.getBoundingClientRect();
  if (!bounds) return [];
  return [...view.querySelectorAll('.gallery-card')].flatMap(card => {
    const poster = card.querySelector('.gallery-card__poster');
    if (requireLoaded && (!poster.complete || !poster.naturalWidth)) return [];
    const rect = card.querySelector('.gallery-card__media').getBoundingClientRect();
    if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 ||
        rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1) return [];
    return [{ id: card.dataset.projectId, poster, rect, objectPosition: getComputedStyle(poster).objectPosition }];
  });
}

export function moveProjectPoster(app, from, to) {
  if (!Element.prototype.animate) return undefined;
  const image = document.createElement('img');
  const tokens = getComputedStyle(app);
  const appRect = app.getBoundingClientRect();
  const geometry = ({ rect, objectPosition }) => ({
    left: `${rect.left - appRect.left}px`,
    top: `${rect.top - appRect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    objectPosition,
  });
  const start = geometry(from);
  const end = geometry(to);
  image.className = 'project-transition-media';
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  image.src = from.poster.currentSrc || from.poster.src;
  Object.assign(image.style, end);
  app.append(image);
  from.poster.style.visibility = 'hidden';
  to.poster.style.visibility = 'hidden';

  const animation = image.animate([start, end], {
    duration: Number.parseFloat(tokens.getPropertyValue('--change')),
    easing: tokens.getPropertyValue('--ease').trim(),
  });
  function cleanUp() {
    from.poster.style.removeProperty('visibility');
    to.poster.style.removeProperty('visibility');
    image.remove();
  }
  animation.onfinish = cleanUp;
  return () => {
    animation.cancel();
    cleanUp();
  };
}
