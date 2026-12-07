# Sigh — website

Public website for an all-in-one AI Discord bot .

- `index.html` — the whole site (plain HTML/CSS/JS, no build step). Light + dark mode.
- Site settings (bot name, Discord client ID, Discord server invite = sign-up list, support link, checkout link) live in the `SITE` object at the bottom of `index.html`.

Hosted with GitHub Pages from the `main` branch. To use a custom domain later: add it under Settings → Pages (this creates a `CNAME` file) and point the domain's DNS at GitHub Pages.
- Puff (the mascot) peeks out from behind cards: `<button class="puff" data-puff="sigh|peek|nap|done">` inside a `.puff-host`; drawing, quotes and behaviour are in the "Puff" script block in `index.html`.
