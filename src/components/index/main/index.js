const html = document.documentElement;
const title = document.querySelector('.sec1-text h1');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
} else if (html.classList.contains('loading')) {
    window.addEventListener('loader:done', run, { once: true });
    setTimeout(run, 10000);
} else {
    run();
}