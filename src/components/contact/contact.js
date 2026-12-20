import './captcha.css';

const API_URL = (import.meta.env?.PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const OWNER_AVATAR = '/images/pfp.webp';
const SITE_KEY = import.meta.env?.PUBLIC_TURNSTILE_SITEKEY || '';
const REQUEST_TIMEOUT = 4000;
const LIVE_INTERVAL = 20000;

const html = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const form = document.querySelector('#contact-form');
const searchInput = document.querySelector('.contact-search input');
const stats = [...document.querySelectorAll('.contact-stat')];
const faqList = document.querySelector('.contact-faq-list');
const faqTitle = document.querySelector('.contact-faq-title');
const tickets = document.querySelector('.contact-tickets');

const STATUS_TEXT = { online: 'Online', idle: 'Idle', dnd: 'Do not disturb', offline: 'Offline' };
const TICKET_TEXT = { new: 'New', open: 'In progress', answered: 'Answered', closed: 'Closed' };

let apiOk = false;
let page = 1;
let hasMore = false;
let query = '';
let moreButton = null;
let shownAnswered = null;
let shownStatus = null;

const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

const api = async (path, options = {}) => {
    const response = await fetch(API_URL + path, {
        ...options,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    return response;
};

const timeAgo = (iso) => {
    const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    const units = [
        ['year', 31536000],
        ['month', 2592000],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
    ];
    for (const [unit, size] of units) {
        if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
    }
    return 'just now';
};

const buildReply = (reply, ticketName) => {
    const owner = reply.author === 'owner';
    const box = el('div', 'contact-reply');

    if (owner) {
        const avatar = el('img', 'contact-reply-avatar');
        avatar.src = OWNER_AVATAR;
        avatar.alt = 'Darkelitus';
        box.append(avatar);
    } else {
        box.append(el('div', 'contact-avatar', (ticketName[0] || '?').toUpperCase()));
    }

    const body = el('div', 'contact-reply-body');
    const head = el('p', 'contact-reply-head');
    head.append(el('span', 'contact-user', owner ? 'Darkelitus' : ticketName));
    if (owner) head.append(el('span', 'contact-badge', 'OWNER'));
    head.append(el('span', 'contact-time', timeAgo(reply.created_at)));
    body.append(head, el('p', 'contact-reply-text', reply.body));
    box.append(body);
    return box;
};

const buildTicket = (item) => {
    const card = el('article', 'contact-ticket contact-fresh');
    card.append(el('span', 'contact-status', TICKET_TEXT[item.status] || item.status));

    const question = el('div', 'contact-question');
    question.append(el('div', 'contact-avatar', (item.name[0] || '?').toUpperCase()));

    const body = el('div', 'contact-question-body');
    const head = el('p', 'contact-question-head');
    head.append(el('span', 'contact-user', item.name), el('span', 'contact-time', timeAgo(item.created_at)));
    body.append(head, el('p', 'contact-question-text', item.message));
    question.append(body);
    card.append(question);

    item.replies.forEach((reply) => card.append(buildReply(reply, item.name)));
    return card;
};

const showEmpty = (text) => {
    tickets.replaceChildren(el('p', 'contact-empty', text));
};

const updateMore = () => {
    if (moreButton) moreButton.remove();
    moreButton = null;
    if (!hasMore) return;
    moreButton = el('button', 'contact-more', 'Load more');
    moreButton.type = 'button';
    moreButton.addEventListener('click', loadMore);
    tickets.append(moreButton);
};

const loadFeed = async (reset) => {
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set('q', query);
    const response = await api('/contact/feed?' + params);
    if (!response.ok) throw new Error('feed ' + response.status);
    const data = await response.json();

    if (reset) tickets.replaceChildren();
    if (moreButton) moreButton.remove();
    data.items.forEach((item) => tickets.append(buildTicket(item)));
    hasMore = data.has_more;

    if (!tickets.children.length) showEmpty(query ? 'No questions found.' : 'No questions yet. Be the first!');
    updateMore();
};

const loadMore = async () => {
    moreButton.disabled = true;
    page += 1;
    try {
        await loadFeed(false);
    } catch {
        page -= 1;
        moreButton.disabled = false;
    }
};

const renderStats = (data) => {
    const numbers = stats.map((s) => s.querySelector('.contact-stat-number'));

    if (data.answered !== shownAnswered) {
        shownAnswered = data.answered;
        numbers[0].textContent = data.answered;
    }

    const status = data.status === 'online' ? 'online' : 'offline';
    if (status !== shownStatus) {
        shownStatus = status;
        const dot = el('span', 'contact-status-dot' + (status === 'online' ? ' is-online' : ''));
        numbers[2].replaceChildren(dot, STATUS_TEXT[status]);
    }
};

const buildFaq = (item) => {
    const details = el('details', 'contact-faq');
    const summary = el('summary');
    summary.append(item.question, el('span', 'contact-faq-arrow'));
    summary.lastChild.setAttribute('aria-hidden', 'true');
    details.append(summary, el('p', null, item.answer));
    return details;
};

const showFaq = (show) => {
    const display = show ? '' : 'none';
    faqTitle.style.display = display;
    faqList.style.display = display;
};

const loadStats = async () => {
    const response = await api('/contact/stats');
    if (response.ok) renderStats(await response.json());
};

const loadFaq = async () => {
    const response = await api('/contact/faq');
    if (!response.ok) throw new Error('faq ' + response.status);
    const items = await response.json();
    faqList.replaceChildren(...items.map(buildFaq));
    showFaq(items.length > 0);
};

const loadData = async () => {
    page = 1;
    query = '';
    const [feed, , faq] = await Promise.allSettled([loadFeed(true), loadStats(), loadFaq()]);

    apiOk = feed.status === 'fulfilled';
    if (!apiOk) showEmpty('The questions could not be loaded right now. Try again later.');
    if (faq.status === 'rejected') showFaq(false);
};

const setupSearch = () => {
    let timer;
    searchInput.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(async () => {
            const term = searchInput.value.trim();
            document.querySelectorAll('.contact-faq').forEach((item) => {
                item.hidden = term !== '' && !item.textContent.toLowerCase().includes(term.toLowerCase());
            });
            if (!apiOk) return;
            query = term;
            page = 1;
            try {
                await loadFeed(true);
            } catch { }
        }, 350);
    });
};

const setupFaq = () => {
    faqList.addEventListener('click', (e) => {
        const summary = e.target.closest('summary');
        if (!summary || reduceMotion) return;
        e.preventDefault();

        const item = summary.parentElement;
        if (item._animation) item._animation.cancel();

        const closed = summary.offsetHeight;
        if (item.open) {
            const from = item.offsetHeight;
            item._animation = item.animate(
                { height: [from + 'px', closed + 'px'] },
                { duration: 280, easing: 'ease' }
            );
            item._animation.onfinish = () => {
                item.open = false;
                item._animation = null;
            };
        } else {
            item.open = true;
            const to = item.offsetHeight;
            item._animation = item.animate(
                { height: [closed + 'px', to + 'px'] },
                { duration: 280, easing: 'ease' }
            );
            item._animation.onfinish = () => {
                item._animation = null;
            };
        }
    });
};

const setNote = (text, type) => {
    let note = form.querySelector('.contact-note');
    if (!note) {
        note = el('p', 'contact-note');
        note.setAttribute('role', 'status');
        form.querySelector('.contact-button').before(note);
    }
    note.textContent = text;
    note.className = 'contact-note' + (type ? ' is-' + type : '');
};

const captchaError = (message) => Object.assign(new Error(message), { captcha: true });

let turnstileReady = null;
const loadTurnstile = () => {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!turnstileReady) {
        turnstileReady = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.async = true;
            script.onload = () => resolve(window.turnstile);
            script.onerror = () => {
                turnstileReady = null;
                reject(captchaError('Could not load the captcha. Check your connection and try again.'));
            };
            document.head.append(script);
        });
    }
    return turnstileReady;
};

const buildCaptchaModal = () => {
    const overlay = el('div', 'captcha-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'captcha-title');

    const card = el('div', 'captcha-card');
    const title = el('h2', 'captcha-title', 'Quick check');
    title.id = 'captcha-title';
    const text = el('p', 'captcha-text', 'Please confirm you are not a bot to send your message.');
    const box = el('div', 'captcha-box');
    const cancel = el('button', 'captcha-cancel', 'Cancel');
    cancel.type = 'button';

    card.append(title, text, box, cancel);
    overlay.append(card);
    document.body.append(overlay);
    return { overlay, box, cancel };
};

const getCaptchaToken = async () => {
    if (!SITE_KEY) return '';
    const turnstile = await loadTurnstile();
    const { overlay, box, cancel } = buildCaptchaModal();

    return new Promise((resolve, reject) => {
        let widgetId;
        let finished = false;
        let guard;

        const finish = (action, value) => {
            if (finished) return;
            finished = true;
            clearTimeout(guard);
            document.removeEventListener('keydown', onKey);
            overlay.classList.remove('is-open');
            html.classList.remove('captcha-open');
            try {
                turnstile.remove(widgetId);
            } catch { }
            setTimeout(() => overlay.remove(), 250);
            action(value);
        };
        const fail = (message) => () => finish(reject, captchaError(message));
        const onKey = (e) => {
            if (e.key === 'Escape') fail('Verification cancelled.')();
        };

        guard = setTimeout(fail('Verification took too long. Please try again.'), 90000);
        document.addEventListener('keydown', onKey);
        cancel.addEventListener('click', fail('Verification cancelled.'));

        try {
            widgetId = turnstile.render(box, {
                sitekey: SITE_KEY,
                theme: 'dark',
                appearance: 'interaction-only',
                'before-interactive-callback': () => {
                    overlay.classList.add('is-open');
                    html.classList.add('captcha-open');
                    cancel.focus();
                },
                callback: (token) => finish(resolve, token),
                'error-callback': fail('The captcha failed. Please try again.'),
                'timeout-callback': fail('The captcha timed out. Please try again.'),
                'expired-callback': fail('The captcha expired. Please try again.'),
            });
        } catch {
            fail('The captcha could not start. Please try again.')();
        }
    });
};

const setupForm = () => {
    form.noValidate = true;
    const button = form.querySelector('.contact-button');
    const buttonText = button.innerHTML;

    const limits = {
        name: [1, 60, 'Please enter your name.'],
        subject: [3, 100, 'The subject needs at least 3 characters.'],
        message: [10, 2000, 'The message needs at least 10 characters.'],
    };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = new FormData(form);
        const value = (key) => String(data.get(key) || '').trim();

        let firstError = null;
        for (const [key, [min, max, text]] of Object.entries(limits)) {
            const field = form.elements[key].closest('.contact-field');
            const bad = value(key).length < min || value(key).length > max;
            field.classList.toggle('is-error', bad);
            if (bad && !firstError) firstError = [key, text];
        }
        if (firstError) {
            setNote(firstError[1], 'error');
            form.elements[firstError[0]].focus();
            return;
        }

        button.disabled = true;
        button.textContent = 'Verifying...';
        setNote('', '');

        try {
            const token = await getCaptchaToken();
            button.textContent = 'Sending...';

            const response = await api('/contact/tickets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: value('name'),
                    subject: value('subject'),
                    message: value('message'),
                    is_public: form.elements.is_public.checked,
                    website: value('website'),
                    turnstile_token: token,
                }),
            });

            if (response.status === 201) {
                form.reset();
                setNote('Sent! I will answer on Discord and the reply shows up here once it is approved.', 'ok');
            } else if (response.status === 429) {
                const wait = Number(response.headers.get('Retry-After'));
                const minutes = wait ? Math.ceil(wait / 60) : 0;
                setNote(
                    minutes ? `Too many messages. Try again in about ${minutes} min.` : 'Too many messages. Try again later.',
                    'error'
                );
            } else if (response.status === 409) {
                setNote('This message was already sent.', 'error');
            } else if (response.status === 400) {
                setNote('The captcha check failed. Please try again.', 'error');
            } else if (response.status === 422) {
                setNote('Some fields are not valid. Check the lengths and try again.', 'error');
            } else {
                setNote('Something went wrong. Please try again later.', 'error');
            }
        } catch (err) {
            setNote(
                err && err.captcha ? err.message : 'Could not reach the server. Please try again later.',
                'error'
            );
        } finally {
            button.disabled = false;
            button.innerHTML = buttonText;
        }
    });

    form.addEventListener('input', (e) => {
        const field = e.target.closest('.contact-field');
        if (field) field.classList.remove('is-error');
    });
};

const reveal = (node, delay, from) => {
    node.classList.add('reveal');
    void node.offsetWidth;
    node.classList.add('armed');
    node.style.setProperty('--delay', delay + 's');
    if (from) {
        node.style.setProperty('--rx', from[0]);
        node.style.setProperty('--ry', from[1]);
    }
    node.addEventListener('transitionend', function done(e) {
        if (e.propertyName !== 'opacity') return;
        node.removeEventListener('transitionend', done);
        node.classList.remove('reveal', 'armed', 'in');
        node.style.removeProperty('--delay');
        node.style.removeProperty('--rx');
        node.style.removeProperty('--ry');
    });
};

const countUp = (node) => {
    const target = Number(node.textContent);
    if (!Number.isFinite(target) || target < 1) return;
    const started = performance.now();
    const step = (now) => {
        const t = Math.min(1, (now - started) / 900);
        node.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(step);
    };
    node.textContent = 0;
    requestAnimationFrame(step);
};

// Elements are hidden right away (while the loader still covers the page) and
// animate in once the loader is gone. Things that come from the API (FAQ,
// tickets, the answered count) animate in when they arrive, so the static part
// of the page never has to wait for the API.
const setupHero = () => {
    const items = [
        ...document.querySelectorAll(
            '.contact-left .mini, .contact-left .title, .contact-left .About, .contact-search, .contact-stat, .contact-faq-title'
        ),
    ];
    items.forEach((node, i) => reveal(node, i * 0.08));
    reveal(form, 0.2, ['3rem', '0']);

    return () => [...items, form].forEach((node) => node.classList.add('in'));
};

const setupFaqReveal = () => {
    const faqs = [...document.querySelectorAll('.contact-faq')];
    faqs.forEach((node, i) => reveal(node, 0.3 + i * 0.08));
    // two frames so the hidden state is painted before the transition starts
    requestAnimationFrame(() =>
        requestAnimationFrame(() => faqs.forEach((node) => node.classList.add('in')))
    );
};

const scrollObserver = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('in');
            scrollObserver.unobserve(entry.target);
        });
    },
    { threshold: 0.15 }
);

const setupScroll = () => {
    document.querySelectorAll('.contact-feed .mini, .contact-feed .title, .contact-feed .About').forEach((node, i) => {
        reveal(node, i * 0.1);
        scrollObserver.observe(node);
    });
};

const setupTicketReveal = () => {
    document.querySelectorAll('.contact-ticket').forEach((node, i) => {
        node.classList.remove('contact-fresh');
        reveal(node, i * 0.1);
        scrollObserver.observe(node);
    });
};

const setupLive = () => {
    let timer;
    const refresh = () => loadStats().catch(() => { });
    const start = () => {
        clearInterval(timer);
        timer = setInterval(refresh, LIVE_INTERVAL);
    };

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            clearInterval(timer);
        } else {
            refresh();
            start();
        }
    });

    if (!document.hidden) start();
};

const loaderDone = () => (window.pageLoader ? window.pageLoader.done : Promise.resolve());

const ready = loadData().catch(() => { });
ready.then(setupLive);

setupSearch();
setupFaq();
setupForm();

const init = async () => {
    if (reduceMotion) return;

    // Hide the static content now, before the loader goes away.
    const startHero = setupHero();
    const heroShown = loaderDone().then(() => {
        startHero();
        setupScroll();
    });

    // API content animates in once both the loader is gone and the data is here.
    await Promise.all([ready, heroShown]);
    setupFaqReveal();
    setupTicketReveal();
    const firstNumber = stats[0] && stats[0].querySelector('.contact-stat-number');
    if (firstNumber) setTimeout(() => countUp(firstNumber), 300);
};

init();
