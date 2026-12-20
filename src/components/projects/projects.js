import { API_URL } from '../../lib/api.js';

const track = document.querySelector('.proj-track');
const selection = document.querySelector('.proj-selection');
const scrollUp = document.querySelector('.content-scroll-up');
const scrollDown = document.querySelector('.content-scroll-down');
const introTemplate = document.querySelector('#proj-intro');
const cardTemplate = document.querySelector('#proj-card-template');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let slides = [];
let dots = [];
let index = 0;

const safeUrl = (value) => {
    if (typeof value !== 'string') return null;
    const url = value.trim();
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith('/') && !url.startsWith('//')) return url;
    return null;
};

const disableButton = (link, text) => {
    link.removeAttribute('href');
    link.classList.add('proj-button-off');
    link.setAttribute('aria-disabled', 'true');
    link.textContent = text;
};

const fetchProjects = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
        const res = await fetch(`${API_URL}/projects?limit=50`, { signal: controller.signal });
        if (!res.ok) throw new Error('API answered ' + res.status);
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    } finally {
        clearTimeout(timer);
    }
};

const buildSlide = (project, i) => {
    const slide = cardTemplate.content.firstElementChild.cloneNode(true);
    const card = slide.querySelector('.proj-card');
    const img = slide.querySelector('.proj-image img');

    slide.id = 'project-' + (i + 1);
    if (i % 2 === 1) card.classList.add('proj-reverse');

    const image = safeUrl(project.image_url);
    if (image) {
        img.src = image;
        img.alt = project.title || '';
    } else {
        img.remove();
    }

    slide.querySelector('.proj-number').textContent = String(i + 1).padStart(2, '0');
    slide.querySelector('.proj-title').textContent = project.title || '';
    slide.querySelector('.proj-desc').textContent = project.description || '';

    const tags = slide.querySelector('.proj-tags');
    (project.tags || []).slice(0, 8).forEach((tag) => {
        const span = document.createElement('span');
        span.textContent = tag;
        tags.appendChild(span);
    });
    if (!tags.children.length) tags.remove();

    const main = slide.querySelector('.proj-button-main');
    const alt = slide.querySelector('.proj-button-alt');

    const live = safeUrl(project.live_url);
    if (live) {
        main.href = live;
        main.target = '_blank';
        main.rel = 'noopener noreferrer';
    } else {
        disableButton(main, 'Not available');
    }

    const source = safeUrl(project.source_url);
    if (source) {
        alt.href = source;
        alt.target = '_blank';
        alt.rel = 'noopener noreferrer';
    } else {
        disableButton(alt, 'Private repository');
    }

    return slide;
};

const render = (projects, failed) => {
    track.replaceChildren();

    if (!projects.length) {
        const slide = document.createElement('section');
        slide.className = 'proj-slide';
        slide.id = 'project-1';
        const intro = introTemplate.content.cloneNode(true);
        intro.querySelector('[data-intro-text]').textContent = failed
            ? 'The projects could not be loaded right now. Try again later.'
            : 'No projects yet. Check back soon.';
        slide.appendChild(intro);
        track.appendChild(slide);
        return;
    }

    projects.forEach((project, i) => {
        const slide = buildSlide(project, i);
        if (i === 0) slide.prepend(introTemplate.content.cloneNode(true));
        track.appendChild(slide);
    });
};

const loadProjects = async () => {
    try {
        render(await fetchProjects(), false);
    } catch (err) {
        console.error('Could not load projects', err);
        render([], true);
    }
};

const nearest = () => {
    const top = track.scrollTop;
    let best = 0;
    slides.forEach((slide, i) => {
        if (Math.abs(slide.offsetTop - top) < Math.abs(slides[best].offsetTop - top)) best = i;
    });
    return best;
};

const goTo = (i) => {
    const target = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({
        top: slides[target].offsetTop,
        behavior: reduceMotion ? 'auto' : 'smooth',
    });
};

const markActive = () => {
    index = nearest();
    dots.forEach((dot, i) => {
        dot.classList.toggle('proj-dot-active', i === index);
        if (i === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
    });
    scrollUp.classList.toggle('hide', index === 0);
    scrollDown.classList.toggle('hide', index === slides.length - 1);
};

// On tablets and phones the track is not its own scroll box (the page just
// scrolls normally), so the slide-show wheel and key handling is skipped.
const slideMode = () => track.scrollHeight > track.clientHeight + 1;

const canScrollInside = (direction) => {
    const slide = slides[index];
    const top = slide.offsetTop;
    const bottom = top + slide.offsetHeight;
    if (direction > 0) return track.scrollTop + track.clientHeight < bottom - 2;
    return track.scrollTop > top + 2;
};

const buildDots = () => {
    selection.replaceChildren();
    dots = slides.map((slide, i) => {
        const dot = document.createElement('a');
        dot.className = 'proj-dot';
        dot.href = '#' + slide.id;
        dot.setAttribute('aria-label', 'Project ' + (i + 1));
        dot.addEventListener('click', (e) => {
            e.preventDefault();
            goTo(i);
        });
        selection.appendChild(dot);
        return dot;
    });
};

const init = () => {
    slides = [...track.querySelectorAll('.proj-slide')];
    if (!slides.length) return;

    buildDots();
    markActive();

    let ticking = false;
    track.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            markActive();
            ticking = false;
        });
    });

    let locked = false;
    let startedAt = 0;
    let unlockTimer;

    const unlock = () => {
        locked = false;
    };

    window.addEventListener(
        'wheel',
        (e) => {
            if (!slideMode()) return;
            if (Math.abs(e.deltaY) < 4) return;
            const direction = e.deltaY > 0 ? 1 : -1;
            if (canScrollInside(direction)) return;
            e.preventDefault();

            const now = performance.now();
            if (locked) {
                clearTimeout(unlockTimer);
                unlockTimer = setTimeout(unlock, Math.max(250, 700 - (now - startedAt)));
                return;
            }

            locked = true;
            startedAt = now;
            goTo(index + direction);
            unlockTimer = setTimeout(unlock, 700);
        },
        { passive: false }
    );

    window.addEventListener('keydown', (e) => {
        if (!slideMode()) return;
        if (e.target.closest('input, textarea, select')) return;
        const keys = {
            ArrowDown: 1,
            PageDown: 1,
            ' ': 1,
            ArrowUp: -1,
            PageUp: -1,
        };
        if (e.key in keys) {
            if (canScrollInside(keys[e.key])) return;
            e.preventDefault();
            goTo(index + keys[e.key]);
        } else if (e.key === 'Home') {
            e.preventDefault();
            goTo(0);
        } else if (e.key === 'End') {
            e.preventDefault();
            goTo(slides.length - 1);
        }
    });

    window.addEventListener('resize', () => {
        if (!slideMode()) return;
        track.scrollTo({ top: slides[index].offsetTop });
    });
};

const ready = loadProjects().then(init);

if (window.pageLoader) window.pageLoader.wait(ready);