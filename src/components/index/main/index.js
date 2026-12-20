const API_URL = (import.meta.env?.PUBLIC_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

const html = document.documentElement;
const title = document.querySelector('.sec1-text h1');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const featuredBox = document.querySelector('.sec2-container');
const featuredText = document.querySelector('[data-featured-text]');
const cardTemplate = document.querySelector('#sec2-card-template');

const safeUrl = (value) => {
    if (typeof value !== 'string') return null;
    const url = value.trim();
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith('/') && !url.startsWith('//')) return url;
    return null;
};

const clip = (text, max) => (text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text);

const buildCard = (project) => {
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    const img = card.querySelector('img');
    const image = safeUrl(project.image_url);

    if (image) {
        img.src = image;
        img.alt = project.title || '';
    } else {
        img.remove();
    }

    card.querySelector('h3').textContent = project.title || '';

    const link = card.querySelector('.sec2-title a');
    const live = safeUrl(project.live_url);
    if (live) {
        link.href = live;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
    } else {
        link.removeAttribute('href');
    }

    card.querySelector(':scope > p').textContent = clip(project.description || '', 110);

    const tags = card.querySelector('.sec2-tags');
    (project.tags || []).slice(0, 3).forEach((tag) => {
        const span = document.createElement('span');
        span.textContent = tag;
        tags.appendChild(span);
    });
    if (!tags.children.length) tags.remove();

    return card;
};

const loadFeatured = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
        const res = await fetch(`${API_URL}/projects?featured=true&limit=4`, { signal: controller.signal });
        if (!res.ok) throw new Error('API answered ' + res.status);
        const projects = await res.json();

        if (!Array.isArray(projects) || !projects.length) {
            featuredBox.remove();
            featuredText.textContent = 'No featured projects yet. Check back soon.';
            return;
        }
        featuredBox.replaceChildren(...projects.map(buildCard));
    } catch (err) {
        console.error('Could not load featured projects', err);
        featuredBox.remove();
        featuredText.textContent = 'The projects could not be loaded right now. Try again later.';
    } finally {
        clearTimeout(timer);
    }
};

if (window.pageLoader) window.pageLoader.wait(loadFeatured());
else loadFeatured();

const reveal = () => {
    html.classList.remove('intro');
    document.querySelector('.char.current')?.classList.remove('current');
};

let started = false;

const run = () => {
    if (started) return;
    started = true;

    title.setAttribute('aria-label', title.textContent.trim());

    const chars = [];

    const wrap = (node) => {
        [...node.childNodes].forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE) {
                let text = child.textContent.replace(/\s+/g, ' ');
                if (!text.trim()) return;
                if (chars.length === 0) text = text.trimStart();

                const frag = document.createDocumentFragment();
                for (const letter of text) {
                    const span = document.createElement('span');
                    span.className = 'char';
                    span.textContent = letter;
                    span.setAttribute('aria-hidden', 'true');
                    frag.appendChild(span);
                    chars.push(span);
                }
                child.replaceWith(frag);
            } else {
                wrap(child);
            }
        });
    };

    wrap(title);
    title.classList.add('ready');

    if (chars.length === 0) {
        reveal();
        return;
    }

    let i = 0;
    setTimeout(() => {
        const timer = setInterval(() => {
            chars[i].classList.add('on', 'current');
            if (i > 0) chars[i - 1].classList.remove('current');
            i++;
            if (i === chars.length) {
                clearInterval(timer);
                setTimeout(reveal, 400);
            }
        }, 90);
    }, 600);
};

if (!title || reduceMotion) {
    reveal();
} else if (window.pageLoader) {
    window.pageLoader.done.then(run);
} else {
    run();
}