import { CategoryFilters } from './CategoryFilters.js';

export function PortfolioGrid({ projects, hrefFor, onOpenProject }) {
  const section = document.createElement('section');
  section.className = 'site-view site-view--portfolio';
  section.setAttribute('aria-labelledby', 'portfolio-title');
  section.inert = true;
  section.innerHTML = `
    <div class="archive-intro">
      <div class="archive-intro__line">
        <h1 id="portfolio-title">Projets</h1>
        <p class="archive-intro__count" aria-live="polite"></p>
      </div>
    </div>
    <div class="project-archive__viewport" role="region" aria-label="Galerie de projets" tabindex="0">
      <ul class="project-archive__grid" role="list"></ul>
    </div>
  `;

  const heading = section.querySelector('.archive-intro');
  const count = section.querySelector('.archive-intro__count');
  const viewport = section.querySelector('.project-archive__viewport');
  const grid = section.querySelector('.project-archive__grid');
  const categoriesFor = project => [project.category, ...(project.categories ?? [])];
  const categories = [...new Set(projects.flatMap(categoriesFor))]
    .filter(category => category && category !== 'VFX / Compositing');

  let sequence = projects;
  let links = new Map();
  let activeCategory = 'Tous';

  const filters = CategoryFilters({
    filters: ['Tous', ...categories],
    onChange(category) {
      if (category === activeCategory) return;
      activeCategory = category;
      filters.setActive(category);
      sequence = category === 'Tous' ? projects : projects.filter(project => categoriesFor(project).includes(category));
      render();
      viewport.scrollTop = 0;
    },
  });
  heading.append(filters.element);

  function text(className, value) {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = value;
    return element;
  }

  function buildCard(project, index) {
    const card = document.createElement('li');
    card.className = 'gallery-card archive-card';
    card.dataset.projectId = project.id;

    const link = document.createElement('a');
    link.className = 'gallery-card__link';
    link.href = hrefFor(project);
    links.set(project.id, link);
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      onOpenProject(project, link, sequence);
    });

    const media = document.createElement('span');
    media.className = 'gallery-card__media';
    const poster = document.createElement('img');
    poster.className = 'gallery-card__poster';
    poster.alt = '';
    poster.loading = index < 7 ? 'eager' : 'lazy';
    poster.decoding = 'async';
    poster.src = project.thumbnail;
    media.append(poster);

    const caption = document.createElement('span');
    caption.className = 'gallery-card__caption';
    caption.append(text('gallery-card__title', project.title));

    const meta = document.createElement('span');
    meta.className = 'gallery-card__meta';
    if (project.client) meta.append(text('gallery-card__client', project.client));
    const role = project.role || project.category;
    if (role) {
      const label = text('gallery-card__role', role);
      label.title = role;
      meta.append(label);
    }
    if (project.year) meta.append(text('gallery-card__year', project.year));
    if (meta.childElementCount) caption.append(meta);

    link.append(media, caption);
    card.append(link);
    return card;
  }

  function render() {
    count.textContent = String(sequence.length);
    count.setAttribute('aria-label', `${sequence.length} projet${sequence.length === 1 ? '' : 's'}`);
    links = new Map();
    grid.replaceChildren(...sequence.map(buildCard));
  }

  render();

  return {
    element: section,
    getSequence: () => sequence,
    getLink: id => links.get(id),
    reveal(id) {
      links.get(id)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    },
    setEnabled(enabled) {
      if (!enabled) viewport.scrollTo({ top: viewport.scrollTop, behavior: 'instant' });
      viewport.classList.toggle('is-frozen', !enabled);
    },
    refreshLinks() {
      for (const project of sequence) links.get(project.id).href = hrefFor(project);
    },
  };
}
