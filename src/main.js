import { projects } from './projects.js';
import { featuredProjectIds } from './featured.js';
import { Header } from './components/Header.js';
import { ProjectGallery } from './components/ProjectGallery.js';
import { PortfolioGrid } from './components/PortfolioGrid.js';
import { VideoOverlay } from './components/VideoOverlay.js';
import { AboutOverlay } from './components/AboutOverlay.js';
import { captureViewPosters, moveProjectPoster } from './sceneTransition.js';

const byId = new Map(projects.map(project => [project.id, project]));
const featured = featuredProjectIds.map(id => byId.get(id)).filter(Boolean);
const projectHash = project => `#project/${project.id}`;
const viewHref = view => `${view === 'portfolio' ? '/portfolio' : '/'}${location.search}`;

const app = document.querySelector('#app');
const header = Header();
const about = AboutOverlay({ onRequestClose: closeDialog, getToggle: () => header.aboutLink });
const detail = VideoOverlay({ projects, onRequestClose: closeDialog, onProjectChange });
const main = document.createElement('main');
main.id = 'main';
main.tabIndex = -1;

const themeToggle = document.createElement('button');
themeToggle.type = 'button';
themeToggle.className = 'theme-toggle';
themeToggle.setAttribute('data-theme-toggle', '');
themeToggle.setAttribute('aria-label', 'Thème clair');
themeToggle.setAttribute('aria-pressed', 'false');
themeToggle.innerHTML = `
  <svg data-theme-icon="moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M20.8 14.3A8.9 8.9 0 1 1 9.7 3.2a7.1 7.1 0 0 0 11.1 11.1Z"/>
  </svg>
  <svg data-theme-icon="sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="4"/>
    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42"/>
  </svg>
`;

let state = {};
let closing = false;
let projectTrigger;
let cancelTransition;
let homeVisited = false;

const home = createHome();
const archive = PortfolioGrid({
  projects,
  hrefFor: project => viewHref('portfolio') + projectHash(project),
  onOpenProject(project, trigger, sequence) { openProject('portfolio', project, trigger, sequence); },
});
const views = { selection: home.element, portfolio: archive.element };

main.append(home.element, archive.element);
app.append(header.element, main, themeToggle, about.element, detail.element);
history.scrollRestoration = 'manual';
if (location.pathname === '/portfolio/') {
  history.replaceState(history.state, '', viewHref('portfolio') + location.hash);
}

function createHome() {
  const element = document.createElement('section');
  element.className = 'site-view site-view--selection';
  element.inert = true;
  const rail = document.createElement('div');
  rail.className = 'view-rail';
  const gallery = ProjectGallery({
    projects: featured,
    leadProjectId: featuredProjectIds[0],
    label: 'Sélection',
    loop: true,
    wheelSurface: app,
    hrefFor: project => viewHref('selection') + projectHash(project),
    onOpenProject(project, trigger, sequence) { openProject('selection', project, trigger, sequence); },
  });
  rail.append(gallery.element);
  element.append(rail);
  return { element, gallery };
}

function readRoute() {
  const view = location.pathname.replace(/\/$/, '') === '/portfolio' || location.hash === '#portfolio'
    ? 'portfolio' : 'selection';
  const project = location.hash.startsWith('#project/') ? byId.get(location.hash.slice(9)) : undefined;
  const modal = project ? 'project' : location.hash === '#about' ? 'about' : '';
  return { view, project, modal };
}

function openProject(view, project, trigger, sequence) {
  projectTrigger = trigger;
  showDialog(view, projectHash(project), {
    projectId: project.id,
    sequence: sequence.map(item => item.id),
  });
}

function showDialog(view, hash, extra = {}) {
  if (closing) return;
  history.pushState({ martinDialog: true, ...extra }, '', viewHref(view) + hash);
  renderRoute();
}

function closeDialog() {
  if (!state.modal || closing) return;
  if (history.state?.martinDialog) {
    closing = true;
    history.back();
  } else {
    history.replaceState(null, '', viewHref(state.view));
    renderRoute();
  }
}

function onProjectChange(index) {
  const project = projects[index];
  if (!project || state.modal !== 'project' || closing) return;
  history.replaceState(history.state, '', viewHref(state.view) + projectHash(project));
  state = { ...state, project };
  updateTitle();
}

function updateTitle() {
  const name = state.project?.title ?? (state.modal === 'about' ? 'À propos' : state.view === 'portfolio' ? 'Projets' : 'Martin Motion');
  document.title = `${name} — Direction Artistique & Motion Design`;
}

function renderRoute() {
  const previous = state;
  state = readRoute();
  const viewChanged = previous.view !== state.view;
  const onArchive = state.view === 'portfolio';
  const current = views[state.view];
  const focusWasInView = viewChanged && main.contains(document.activeElement);
  if (viewChanged || state.modal) {
    cancelTransition?.();
    cancelTransition = undefined;
  }
  const movingBetweenViews = viewChanged && previous.view && !previous.modal && !state.modal;
  const previousPosters = movingBetweenViews && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? captureViewPosters(views[previous.view])
    : [];

  app.dataset.view = state.view;
  app.dataset.overlay = state.modal;
  header.update(state.view, state.modal, viewHref(state.view) + '#about');

  for (const [view, page] of Object.entries(views)) {
    const active = view === state.view;
    page.classList.toggle('is-current', active);
    page.inert = !active || Boolean(state.modal);
  }
  main.inert = Boolean(state.modal);
  themeToggle.inert = Boolean(state.modal);
  home.gallery.setEnabled(!onArchive && !state.modal);
  archive.setEnabled(onArchive && !state.modal);

  if (!onArchive && !homeVisited) {
    if (state.project && featured.includes(state.project)) home.gallery.setAnchor(state.project.id);
    else home.gallery.peek();
    homeVisited = true;
  } else if (onArchive && !previous.view && state.project) {
    archive.reveal(state.project.id);
  }

  if (previousPosters.length) {
    const targets = captureViewPosters(current, { requireLoaded: false });
    const from = previousPosters.find(item => targets.some(target => target.id === item.id));
    if (from) cancelTransition = moveProjectPoster(app, from, targets.find(item => item.id === from.id));
  }

  if (previous.modal === 'about' && state.modal !== 'about') {
    about.close({ fromRouter: true, restoreFocus: !state.modal && !viewChanged });
  }
  if (previous.modal === 'project' && state.modal !== 'project') {
    detail.close({ fromRouter: true, restoreFocus: !state.modal && !viewChanged });
  }
  if (state.modal === 'about' && previous.modal !== 'about') about.open(header.aboutLink);
  if (state.project && (previous.project !== state.project || previous.modal !== 'project')) {
    const sequence = history.state?.sequence?.map(id => byId.get(id)).filter(Boolean)
      ?? (onArchive ? archive.getSequence() : featured);
    const trigger = projectTrigger?.isConnected ? projectTrigger : null;
    const savedId = history.state?.projectId ?? state.project.id;
    const visibleLink = onArchive ? archive.getLink(savedId)
      : [...current.querySelectorAll('.gallery-card:not([data-loop-copy])')].find(card => card.dataset.projectId === savedId)
        ?.querySelector('.gallery-card__link');
    detail.open(state.project, projects.indexOf(state.project), trigger ?? visibleLink ?? main,
      sequence.includes(state.project) ? sequence : projects);
    projectTrigger = undefined;
  }

  updateTitle();
  home.gallery.refreshLinks();
  archive.refreshLinks();
  if (focusWasInView && !state.modal) main.focus({ preventScroll: true });
}

function syncHistory() {
  closing = false;
  renderRoute();
}

app.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (link.classList.contains('skip-link')) {
    event.preventDefault();
    main.focus({ preventScroll: true });
  } else if (link === header.aboutLink) {
    event.preventDefault();
    if (state.modal === 'about') closeDialog();
    else showDialog(state.view, '#about');
  } else if (link.dataset.routeLink) {
    event.preventDefault();
    if (state.modal || link.dataset.routeLink === state.view) return;
    history.pushState(null, '', viewHref(link.dataset.routeLink));
    renderRoute();
  }
});
window.addEventListener('popstate', syncHistory);
window.addEventListener('hashchange', syncHistory);
renderRoute();
requestAnimationFrame(() => { app.dataset.ready = ''; });
