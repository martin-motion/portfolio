const DRAG_THRESHOLD = 6;
const MAX_PLAYING_PREVIEWS = 3;
const PREVIEW_SETTLE_DELAY = 140;
const MIN_PREVIEW_VISIBILITY = .6;
const MIN_INTERACTIVE_PREVIEW_VISIBILITY = .2;
const DRIFT_PIXELS_PER_SECOND = 36;
const DRIFT_IDLE_DELAY = 1050;
const DRIFT_PREVIEW_INTERVAL = 250;
const wrap = (value, length) => ((value % length) + length) % length;

export function ProjectGallery({ projects, leadProjectId, hrefFor, onOpenProject, label, loop = false, wheelSurface }) {
  const element = document.createElement('section');
  element.className = 'gallery';
  element.setAttribute('aria-label', label);

  const viewport = document.createElement('div');
  viewport.className = 'gallery__viewport';
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'group');
  viewport.setAttribute('aria-label', label);

  const track = document.createElement('ul');
  track.className = 'gallery__track';
  track.setAttribute('role', 'list');
  viewport.append(track);
  element.append(viewport);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const sequence = [...projects];
  let enabled = false;
  let activeIndex = -1;
  let stepTarget = null;
  let stepTimer = 0;
  let drag = null;
  let suppressClick = null;
  let glideFrame = 0;
  let scrollFrame = 0;
  let driftFrame = 0;
  let driftTimer = 0;
  let touchActive = false;
  let lastMousePosition;

  let hoveredCard = null;
  let focusedCard = null;
  let previewTimer = 0;
  const previews = new Map();
  const unavailablePreviews = new Set();
  const cards = sequence.map((project, index) => createCard(project, index));
  const canLoop = loop && cards.length > 1;
  const copies = () => sequence.map((project, index) => createCard(project, index, true));
  const renderedCards = canLoop ? [...copies(), ...cards, ...copies()] : cards;
  viewport.toggleAttribute('data-loop', canLoop);
  track.replaceChildren(...renderedCards.map(card => card.item));
  setActive(0);

  function createCard(project, index, copy = false) {
    const item = document.createElement('li');
    const lead = project.id === leadProjectId;
    item.className = lead ? 'gallery-card gallery-card--lead' : 'gallery-card';
    item.dataset.projectId = project.id;
    if (copy) {
      item.dataset.loopCopy = '';
      item.setAttribute('aria-hidden', 'true');
    }

    const link = document.createElement('a');
    link.className = 'gallery-card__link';
    link.href = hrefFor(project);
    link.setAttribute('aria-label', project.title);
    link.draggable = false;
    link.tabIndex = -1;

    const media = document.createElement('span');
    media.className = 'gallery-card__media';
    const poster = document.createElement('img');
    poster.className = 'gallery-card__poster';
    poster.alt = '';
    poster.loading = 'lazy';
    poster.decoding = 'async';
    poster.src = project.thumbnail;
    poster.draggable = false;
    media.append(poster);

    link.append(media);
    item.append(link);

    const card = { item, link, media, poster, project, index, lead };
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hoveredCard = card;
      updatePreviews(true);
    });
    link.addEventListener('pointerleave', () => {
      if (hoveredCard === card) hoveredCard = null;
      updatePreviews(true);
    });
    if (copy) {
      // Keep pointer access and real links without moving focus into the hidden copy.
      link.addEventListener('mousedown', event => event.preventDefault());
    } else {
      link.addEventListener('focus', () => {
        setActive(index);
        if (link.matches(':focus-visible')) focusedCard = card;
        updatePreviews(true);
      });
      link.addEventListener('blur', () => {
        if (focusedCard === card) focusedCard = null;
        updatePreviews(true);
      });
    }
    link.addEventListener('click', event => {
      if (suppressClick !== null && event.detail > 0) {
        event.preventDefault();
        return;
      }
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!enabled) return;
      event.preventDefault();
      if (copy) {
        stopMotion();
        alignOriginal(card);
      }
      onOpenProject(project, cards[index].link, sequence);
    });
    return card;
  }

  function getLeadingOffset() {
    const style = getComputedStyle(viewport);
    return parseFloat(style.scrollPaddingInlineStart) || parseFloat(getComputedStyle(track).paddingInlineStart) || 0;
  }

  function cardLeft(card) {
    return card.item.getBoundingClientRect().left;
  }

  function alignOriginal(card) {
    const original = cards[card.index];
    if (card === original) return;
    viewport.scrollTo({ left: viewport.scrollLeft + cardLeft(original) - cardLeft(card), behavior: 'instant' });
  }

  function loopGeometry() {
    if (renderedCards.length === cards.length || !viewport.clientWidth) return null;
    const first = cardLeft(cards[0]);
    const period = first - cardLeft(renderedCards[0]);
    const start = viewport.scrollLeft + first - viewport.getBoundingClientRect().left - getLeadingOffset();
    const edge = viewport.scrollWidth - viewport.clientWidth;
    if (period <= 0 || edge + 1 < start + period) return null;
    return { start, period, edge };
  }

  function scrollBy(distance, geometry = loopGeometry()) {
    let left = viewport.scrollLeft + distance;
    let recentered = false;
    if (geometry) {
      const { start, period, edge } = geometry;
      // The copies give each end room to wrap before the native scroll area clamps.
      const lower = start / 2;
      const upper = (edge + start + period) / 2;
      if (left < lower || left > upper) {
        left = start + wrap(left - start, period);
        recentered = true;
      }
    }
    if (Math.abs(left - viewport.scrollLeft) > .01) viewport.scrollLeft = left;
    return recentered;
  }

  function nearestCard() {
    if (!viewport.clientWidth) return cards[Math.max(0, activeIndex)];

    const leadingEdge = viewport.getBoundingClientRect().left + getLeadingOffset();
    let nearest;
    let nearestDistance = Infinity;
    for (const card of renderedCards) {
      const distance = Math.abs(cardLeft(card) - leadingEdge);
      if (distance < nearestDistance) {
        nearest = card;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  function nearestIndex() {
    return nearestCard()?.index ?? -1;
  }

  function setActive(index) {
    if (!cards[index] || index === activeIndex) return;
    if (cards[activeIndex]) cards[activeIndex].link.tabIndex = -1;
    activeIndex = index;
    cards[index].link.tabIndex = 0;
  }

  function reveal(index, { smooth = false, focus = false } = {}) {
    const card = cards[index];
    if (!card || !viewport.clientWidth) return;
    const left = viewport.scrollLeft + cardLeft(card) -
      viewport.getBoundingClientRect().left - getLeadingOffset();
    setActive(index);
    viewport.scrollTo({ left, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant' });
    if (focus) card.link.focus({ preventScroll: true });
  }

  function setAnchor(id) {
    const index = cards.findIndex(card => card.project.id === id);
    if (index >= 0) reveal(index);
  }

  function getAnchor() {
    return cards[nearestIndex()]?.project.id;
  }

  function canDrift() {
    const active = document.activeElement;
    return enabled && !document.hidden && !reducedMotion.matches &&
      !touchActive && !drag && !glideFrame && stepTarget === null &&
      !(viewport.contains(active) && active.matches(':focus-visible'));
  }

  function stopDrift() {
    clearTimeout(driftTimer);
    cancelAnimationFrame(driftFrame);
    driftTimer = 0;
    driftFrame = 0;
  }

  function scheduleDrift() {
    stopDrift();
    if (canLoop && enabled && !document.hidden && !reducedMotion.matches && !touchActive) {
      driftTimer = setTimeout(startDrift, DRIFT_IDLE_DELAY);
    }
  }

  function startDrift() {
    driftTimer = 0;
    if (!canDrift()) return;
    const geometry = loopGeometry();
    if (!geometry) return;

    let lastFrame = performance.now();
    let lastPreview = lastFrame;
    let pixels = 0;
    function advance(now) {
      if (!canDrift()) {
        stopDrift();
        return;
      }

      // Safari can ignore small scroll steps at fractional page zoom levels.
      pixels += Math.max(0, Math.min(now - lastFrame, 50)) * DRIFT_PIXELS_PER_SECOND / 1000;
      lastFrame = now;
      if (pixels >= 1) {
        const distance = Math.floor(pixels);
        const before = viewport.scrollLeft;
        const recentered = scrollBy(distance, geometry);
        pixels -= recentered ? distance : viewport.scrollLeft - before;
        if (recentered || now - lastPreview >= DRIFT_PREVIEW_INTERVAL) {
          lastPreview = now;
          if (!viewport.contains(document.activeElement)) setActive(nearestIndex());
          updatePreviews();
        }
      }
      driftFrame = requestAnimationFrame(advance);
    }
    driftFrame = requestAnimationFrame(advance);
  }

  function stopMotion() {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    if (stepTarget !== null) {
      finishStep();
      viewport.scrollTo({ left: viewport.scrollLeft, behavior: 'instant' });
    }
  }

  function finishStep() {
    clearTimeout(stepTimer);
    stepTarget = null;
  }

  function moveTo(index, focus) {
    stepTarget = index;
    clearTimeout(stepTimer);
    stepTimer = setTimeout(finishStep, 160);
    reveal(index, { smooth: true, focus });
  }

  function step(direction, focus = false) {
    if (!enabled || !cards.length) return;
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    const focusedIndex = cards.findIndex(card => card.link === document.activeElement);
    const index = focus && focusedIndex >= 0 ? focusedIndex : stepTarget ?? nearestIndex();
    const geometry = loopGeometry();
    if (!geometry) {
      moveTo(Math.min(cards.length - 1, Math.max(0, index + direction)), focus);
      return;
    }

    const target = wrap(index + direction, cards.length);
    const { period } = geometry;
    const anchor = viewport.scrollLeft + cardLeft(cards[index]) - viewport.getBoundingClientRect().left - getLeadingOffset();
    const distance = viewport.scrollLeft - anchor;
    const nearest = anchor + wrap(distance + period / 2, period) - period / 2;
    // Rebase the current view so the original link is the destination at either seam.
    const shift = target - index === direction ? 0 : -direction * period;
    if (Math.abs(nearest + shift - viewport.scrollLeft) > 1) {
      viewport.scrollTo({ left: nearest + shift, behavior: 'instant' });
    }
    moveTo(target, focus);
  }

  function refreshLinks() {
    renderedCards.forEach(card => { card.link.href = hrefFor(card.project); });
  }

  function prioritizeVisiblePosters() {
    const bounds = viewport.getBoundingClientRect();
    for (const { poster, media } of renderedCards) {
      const rect = media.getBoundingClientRect();
      if (rect.left < bounds.right && rect.right > bounds.left) poster.loading = 'eager';
    }
  }

  function visiblePreviews() {
    const bounds = viewport.getBoundingClientRect();
    const midpoint = (bounds.left + bounds.right) / 2;
    const candidates = [];
    for (const card of renderedCards) {
      if (unavailablePreviews.has(card.project.id)) continue;
      // Measure the slot, so the upward hover animation does not affect playback.
      const rect = card.item.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const width = Math.min(bounds.right, window.innerWidth, rect.right) - Math.max(bounds.left, 0, rect.left);
      const height = Math.min(bounds.bottom, window.innerHeight, rect.bottom) - Math.max(bounds.top, 0, rect.top);
      if (width <= 0 || height <= 0) continue;

      const interactionPriority = card === hoveredCard ? 2 : card === focusedCard ? 1 : 0;
      const coverage = width * height / (rect.width * rect.height);
      if (coverage < (interactionPriority ? MIN_INTERACTIVE_PREVIEW_VISIBILITY : MIN_PREVIEW_VISIBILITY)) continue;
      const priority = interactionPriority * 2 + Number(card.lead);
      const distance = Math.abs((rect.left + rect.right) / 2 - midpoint);
      candidates.push({ card, priority, coverage, distance });
    }
    candidates.sort((a, b) => b.priority - a.priority || b.coverage - a.coverage || a.distance - b.distance);
    const visible = new Map();
    for (const { card } of candidates) {
      if (!visible.has(card.project.id)) visible.set(card.project.id, card);
    }
    return visible;
  }

  function stopPreview(id) {
    const { video } = previews.get(id);
    previews.delete(id);
    video.pause();
    video.removeAttribute('src');
    video.remove();
    video.load();
  }

  function stopPreviews() {
    clearTimeout(previewTimer);
    for (const id of previews.keys()) stopPreview(id);
  }

  function playPreview(card) {
    const id = card.project.id;
    const video = document.createElement('video');
    video.className = 'gallery-card__preview';
    video.muted = video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'metadata';
    video.disablePictureInPicture = true;
    video.setAttribute('aria-hidden', 'true');
    const failed = error => {
      if (error?.name === 'AbortError') return;
      if (previews.get(id)?.video !== video) return;
      unavailablePreviews.add(id);
      stopPreview(id);
      updatePreviews(true);
    };
    video.addEventListener('playing', () => {
      const showFrame = () => {
        if (previews.get(id)?.video === video && video.readyState >= 2 && !video.paused) video.classList.add('is-playing');
      };
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(showFrame);
      requestAnimationFrame(showFrame);
    }, { once: true });
    video.addEventListener('error', failed, { once: true });

    previews.set(id, { card, video, failed });
    card.media.append(video);
    video.src = `/assets/previews/${encodeURIComponent(id)}.mp4`;
    video.play().catch(failed);
  }

  function updatePreviews(settle = false) {
    clearTimeout(previewTimer);
    if (!enabled || document.hidden || reducedMotion.matches || connection?.saveData) {
      stopPreviews();
      return;
    }

    const visible = visiblePreviews();
    for (const [id, preview] of previews) {
      const card = visible.get(id);
      if (!card) {
        stopPreview(id);
      } else if (card !== preview.card) {
        // Move the existing video when the infinite rail swaps a card for its copy.
        preview.card = card;
        if (card.media.moveBefore) card.media.moveBefore(preview.video, null);
        else card.media.append(preview.video);
        preview.video.play().catch(preview.failed);
      }
    }
    if (drag?.moved || glideFrame) return;
    if (settle) {
      previewTimer = setTimeout(updatePreviews, PREVIEW_SETTLE_DELAY);
      return;
    }

    const selected = new Map([...visible].slice(0, MAX_PLAYING_PREVIEWS));
    for (const id of previews.keys()) {
      if (!selected.has(id)) stopPreview(id);
    }
    for (const [id, card] of selected) {
      if (!previews.has(id)) playPreview(card);
    }
  }

  function finishDrag(event, glide = false) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const ended = drag;
    drag = null;
    viewport.classList.remove('is-dragging');
    if (viewport.hasPointerCapture(ended.id)) viewport.releasePointerCapture(ended.id);

    if (!ended.moved) {
      scheduleDrift();
      updatePreviews(true);
      return;
    }
    suppressClick = ended.id;
    if (!glide || reducedMotion.matches || performance.now() - ended.time > 90) {
      scheduleDrift();
      updatePreviews(true);
      return;
    }

    let velocity = Math.max(-2.2, Math.min(2.2, ended.velocity));
    let lastTime = performance.now();
    function advance(now) {
      const time = Math.min(now - lastTime, 32);
      lastTime = now;
      const before = viewport.scrollLeft;
      scrollBy(velocity * time);
      velocity *= Math.exp(-time / 130);
      if (viewport.scrollLeft !== before && Math.abs(velocity) > 0.05) {
        glideFrame = requestAnimationFrame(advance);
      } else {
        glideFrame = 0;
        scheduleDrift();
        updatePreviews(true);
      }
    }
    glideFrame = requestAnimationFrame(advance);
  }

  function freeze() {
    stopMotion();
    viewport.scrollTo({ left: viewport.scrollLeft, behavior: 'instant' });
    finishDrag();
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    touchActive = false;
    lastMousePosition = undefined;
    hoveredCard = null;
    focusedCard = null;
    stopDrift();
    stopPreviews();
  }

  function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    viewport.classList.toggle('is-frozen', !value);
    if (value) {
      if (loopGeometry() && viewport.scrollLeft <= 1) reveal(0);
      prioritizeVisiblePosters();
      scheduleDrift();
      updatePreviews(true);
    } else freeze();
  }

  viewport.addEventListener('scroll', () => {
    if (!enabled || scrollFrame || driftFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (!enabled || driftFrame) return;
      if (stepTarget !== null) {
        clearTimeout(stepTimer);
        stepTimer = setTimeout(finishStep, 160);
      } else {
        scrollBy(0);
        // Let native touch momentum settle before automatic movement resumes.
        if (!drag && !glideFrame) scheduleDrift();
      }
      if (stepTarget === null && !viewport.contains(document.activeElement)) {
        setActive(nearestIndex());
      }
      updatePreviews(true);
    });
  }, { passive: true });

  (wheelSurface ?? viewport).addEventListener('wheel', event => {
    if (!enabled || event.ctrlKey || event.metaKey) return;
    scheduleDrift();
    stopMotion();
    const horizontal = event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY);
    if (horizontal && !loopGeometry()) return;
    if (viewport.scrollWidth <= viewport.clientWidth) return;
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
    event.preventDefault();
    scrollBy((horizontal ? event.deltaX || event.deltaY : event.deltaY) * multiplier);
  }, { passive: false });

  viewport.addEventListener('focus', () => {
    if (!enabled || !loopGeometry() || !viewport.matches(':focus-visible')) return;
    const nearest = nearestCard();
    alignOriginal(nearest);
    setActive(nearest.index);
  });

  viewport.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) stopDrift();
  });
  viewport.addEventListener('focusout', event => {
    if (!viewport.contains(event.relatedTarget)) scheduleDrift();
  });

  viewport.addEventListener('keydown', event => {
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const focus = event.target !== viewport;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      scheduleDrift();
      step(event.key === 'ArrowLeft' ? -1 : 1, focus);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      scheduleDrift();
      stopMotion();
      moveTo(event.key === 'Home' ? 0 : cards.length - 1, focus);
    }
  });

  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('touchstart', () => {
    if (!enabled) return;
    touchActive = true;
    suppressClick = null;
    stopMotion();
    stopDrift();
  }, { passive: true });

  function finishTouch(event) {
    if (!touchActive || event.touches.length) return;
    touchActive = false;
    scheduleDrift();
  }

  window.addEventListener('touchend', finishTouch, { passive: true });
  window.addEventListener('touchcancel', finishTouch, { passive: true });

  viewport.addEventListener('pointerdown', event => {
    if (!enabled || !event.isPrimary || event.pointerType !== 'mouse' || event.button !== 0 ||
        viewport.scrollWidth <= viewport.clientWidth) return;
    stopMotion();
    suppressClick = null;
    stopDrift();
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      lastX: event.clientX,
      time: performance.now(),
      velocity: 0,
      moved: false,
    };
  });

  viewport.addEventListener('pointermove', event => {
    if (!enabled || event.pointerType !== 'mouse') return;
    if (!drag) {
      const { clientX, clientY } = event;
      // Cards can move underneath a stationary pointer without user interaction.
      if (clientX !== lastMousePosition?.x || clientY !== lastMousePosition?.y) {
        lastMousePosition = { x: clientX, y: clientY };
        scheduleDrift();
      }
      return;
    }
    if (event.pointerId !== drag.id) return;
    if (!(event.buttons & 1)) {
      finishDrag(event);
      return;
    }
    const distance = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(distance) < DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    event.preventDefault();
    const time = performance.now();
    const delta = drag.lastX - event.clientX;
    const velocity = delta / Math.max(8, time - drag.time);
    drag.velocity = drag.velocity * 0.35 + velocity * 0.65;
    drag.lastX = event.clientX;
    drag.time = time;
    scrollBy(delta);
  });

  window.addEventListener('pointerup', event => finishDrag(event, true));
  viewport.addEventListener('pointercancel', event => finishDrag(event));
  viewport.addEventListener('lostpointercapture', event => {
    if (event.target === viewport) finishDrag(event);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) freeze();
    else {
      scheduleDrift();
      updatePreviews(true);
    }
  });
  window.addEventListener('pagehide', () => {
    stopDrift();
    stopPreviews();
  });
  function refreshMotion() {
    scheduleDrift();
    updatePreviews(true);
  }
  window.addEventListener('pageshow', refreshMotion);
  reducedMotion.addEventListener('change', refreshMotion);
  connection?.addEventListener?.('change', () => updatePreviews(true));
  if ('ResizeObserver' in window) {
    new ResizeObserver(refreshMotion).observe(viewport);
  }

  return { element, setEnabled, freeze, getAnchor, setAnchor, refreshLinks };
}
