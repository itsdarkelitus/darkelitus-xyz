const title = document.querySelector('.text h1');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (title && reduceMotion) {
    title.classList.add('ready');
}

if (title && !reduceMotion) {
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

    let i = 0;
    setTimeout(() => {
        const timer = setInterval(() => {
            chars[i].classList.add('on', 'current');
            if (i > 0) chars[i - 1].classList.remove('current');
            i++;
            if (i === chars.length) clearInterval(timer);
        }, 90);
    }, 600);
}