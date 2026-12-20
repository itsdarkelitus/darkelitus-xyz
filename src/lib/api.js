// Where the frontend finds the API.
//
// 1. PUBLIC_API_URL in .env always wins (handy to point your local site at
//    the live API: PUBLIC_API_URL=https://api.darkelitus.xyz).
// 2. Opened on your own machine or local network (localhost, 127.0.0.1,
//    192.168.x.x, ...) -> the local API on port 8000 of that same host.
// 3. Anywhere else (the real site) -> https://api.darkelitus.xyz

const LIVE_API = 'https://api.darkelitus.xyz';
const LOCAL_API_PORT = 8000;

const isLocalHost = (host) =>
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host === '::1' ||
    host.endsWith('.local') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);

const pickApiUrl = () => {
    const fromEnv = import.meta.env?.PUBLIC_API_URL;
    if (fromEnv) return fromEnv;

    const host = window.location.hostname;
    if (isLocalHost(host)) return `http://${host}:${LOCAL_API_PORT}`;
    return LIVE_API;
};

export const API_URL = pickApiUrl().replace(/\/+$/, '');
