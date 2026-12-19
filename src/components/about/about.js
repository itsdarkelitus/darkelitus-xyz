const BIRTHDAY = { year: 2005, month: 7, day: 14 };
const TIME_ZONE = 'Europe/Amsterdam';

const html = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const getAge = () => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIME_ZONE,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
    }).formatToParts(new Date());
    const get = (type) => Number(parts.find((p) => p.type === type).value);

    const year = get('year');
    const month = get('month');
    const day = get('day');

    let age = year - BIRTHDAY.year;
    if (month < BIRTHDAY.month || (month === BIRTHDAY.month && day < BIRTHDAY.day)) age -= 1;
    return age;
};

const ageEl = document.querySelector('[data-age]');
const age = getAge();
if (ageEl) ageEl.textContent = age;

const countUp = () => {
    if (!ageEl || reduceMotion) return;
    const duration = 900;
    const started = performance.now();
    const step = (now) => {
        const t = Math.min(1, (now - started) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        ageEl.textContent = Math.round(age * eased);
        if (t < 1) requestAnimationFrame(step);
    };
    ageEl.textContent = 0;
    requestAnimationFrame(step);
};

const loadImages = () => {
    const images = [...document.querySelectorAll('.about-pfp img')];
    return Promise.all(
        images.map((img) => (img.decode ? img.decode().catch(() => { }) : Promise.resolve()))
    );
};

const loaderFinished = () =>
    new Promise((resolve) => {
        if (!html.classList.contains('loading')) return resolve();
        window.addEventListener('loader:done', resolve, { once: true });
        const check = setInterval(() => {
            if (!html.classList.contains('loading')) {
                clearInterval(check);
                resolve();
            }
        }, 100);
    });

const reveal = (el, delay, from) => {
    el.classList.add('reveal');
    void el.offsetWidth;
    el.classList.add('armed');
    el.style.setProperty('--delay', delay + 's');
    if (from) {
        el.style.setProperty('--rx', from[0]);
        el.style.setProperty('--ry', from[1]);
    }
    el.addEventListener('transitionend', function done(e) {
        if (e.propertyName !== 'opacity') return;
        el.removeEventListener('transitionend', done);
        el.classList.remove('reveal', 'armed', 'in');
        el.style.removeProperty('--delay');
        el.style.removeProperty('--rx');
        el.style.removeProperty('--ry');
    });
};

const setupHero = () => {
    const items = [
        ...document.querySelectorAll(
            '.about-info .mini, .about-info .title, .about-sub, .about-info .About, .about-info > .about-button, .about-find'
        ),
    ];

    const pfp = document.querySelector('.about-pfp');
    if (pfp) reveal(pfp, 0, ['-3rem', '0']);
    items.forEach((el, i) => reveal(el, 0.15 + i * 0.1));

    return () => {
        [pfp, ...items].forEach((el) => el && el.classList.add('in'));
        setTimeout(countUp, 500);
    };
};

const setupScroll = () => {
    const groups = [
        ['.about-heading'],
        ['.about-card'],
        ['.about-toolkit-title', '.about-tools span'],
        ['.about-contact'],
    ];

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('in');
                observer.unobserve(entry.target);
            });
        },
        { threshold: 0.2 }
    );

    groups.forEach((selectors) => {
        document.querySelectorAll(selectors.join(',')).forEach((el, i) => {
            reveal(el, i * 0.1);
            observer.observe(el);
        });
    });
};

const init = async () => {
    if (reduceMotion) return;
    const startHero = setupHero();
    setupScroll();
    await loaderFinished();
    startHero();
};

const ready = loadImages();
if (window.pageLoader) window.pageLoader.wait(ready);

init();