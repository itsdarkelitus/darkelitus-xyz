const track = document.querySelector('.proj-track');
const selection = document.querySelector('.proj-selection');
const scrollUp = document.querySelector('.content-scroll-up');
const scrollDown = document.querySelector('.content-scroll-down');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let slides = [];
let dots = [];
let index = 0;

const loadProjects = async () => {
    // later: fetch the projects from the API and build the slides here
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
        track.scrollTo({ top: slides[index].offsetTop });
    });
};

const ready = loadProjects()
    .catch((err) => console.error('Could not load projects', err))
    .then(init);

if (window.pageLoader) window.pageLoader.wait(ready);