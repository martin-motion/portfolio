const focusable = 'button, a[href], video[controls], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function OverlayDialog({ element, panel, closeButton, getToggle, onRequestClose, onClose, onKeydown }) {
  let restoreFocusTo;
  let backdropPressed = false;
  let focusFrame;

  element.inert = true;
  element.setAttribute('aria-hidden', 'true');

  const isOpen = () => !element.inert;
  const firstEdge = document.createElement('span');
  const lastEdge = document.createElement('span');

  for (const edge of [firstEdge, lastEdge]) {
    edge.tabIndex = 0;
    edge.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  }
  panel.prepend(firstEdge);
  panel.append(lastEdge);

  function getAvailableToggle() {
    const toggle = getToggle?.();
    return toggle && !toggle.closest('[inert]') && toggle.getClientRects().length ? toggle : null;
  }

  function getFocusableControls() {
    return [...panel.querySelectorAll(focusable)].filter(control =>
      control !== firstEdge && control !== lastEdge &&
      !control.matches(':disabled, [tabindex="-1"]') && control.getClientRects().length > 0
    );
  }

  firstEdge.addEventListener('focus', () => {
    (getAvailableToggle() ?? getFocusableControls().at(-1))?.focus();
  });
  lastEdge.addEventListener('focus', () => {
    (getAvailableToggle() ?? getFocusableControls()[0])?.focus();
  });

  function open(trigger) {
    if (isOpen()) return;
    restoreFocusTo = trigger ?? document.activeElement;
    element.inert = false;
    element.setAttribute('aria-hidden', 'false');
    panel.scrollTop = 0;
    focusFrame = requestAnimationFrame(() => {
      if (!isOpen()) return;
      closeButton.focus({ preventScroll: true });
      if (document.activeElement !== closeButton) {
        focusFrame = requestAnimationFrame(() => {
          if (isOpen() && !panel.contains(document.activeElement)) closeButton.focus({ preventScroll: true });
        });
      }
    });
  }

  function close({ fromRouter = false, restoreFocus = true } = {}) {
    if (!isOpen()) return;
    if (!fromRouter && onRequestClose) return onRequestClose();

    cancelAnimationFrame(focusFrame);
    if (element.contains(document.activeElement)) document.activeElement.blur();
    element.inert = true;
    element.setAttribute('aria-hidden', 'true');
    onClose?.();

    const target = restoreFocusTo;
    if (restoreFocus && target?.isConnected) {
      queueMicrotask(() => {
        if (!isOpen()) target.focus({ preventScroll: true });
      });
    }
  }

  closeButton.addEventListener('click', () => close());
  element.addEventListener('pointerdown', event => { backdropPressed = event.target === element; });
  element.addEventListener('click', event => {
    if (event.target === element && (backdropPressed || event.detail === 0)) close();
    backdropPressed = false;
  });

  document.addEventListener('keydown', event => {
    if (!isOpen() || event.defaultPrevented) return;
    if (event.key === 'Escape' && !document.fullscreenElement && !document.webkitFullscreenElement) {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') {
      if (panel.contains(event.target)) onKeydown?.(event);
      return;
    }

    if (event.target !== getAvailableToggle()) return;
    const available = getFocusableControls();
    event.preventDefault();
    (event.shiftKey ? available.at(-1) : available[0])?.focus();
  });

  return { element, isOpen, open, close };
}
