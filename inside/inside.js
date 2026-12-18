// /inside/: the night film on its own page (same film as the homepage hero).
import { mountNightFilm } from '../assets/night-film.js?v=4';

const SITE = {
    clientId: '1579165709441826836',
    permissions: '564378566258422', // same narrow invite as the homepage (no Administrator)
};
const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${SITE.clientId}&permissions=${SITE.permissions}&scope=bot+applications.commands`;
document.querySelectorAll('[data-invite]').forEach((a) => Object.assign(a, { href: inviteUrl, target: '_blank', rel: 'noopener' }));

mountNightFilm(document.querySelector('[data-nf]'), { main: document.getElementById('main') });
