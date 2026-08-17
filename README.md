# Animated Login Page

A premium, heavily animated glassmorphism login page built with **HTML5, CSS3 and vanilla JavaScript only** — no React, Vue, Angular, Bootstrap, Tailwind, or any other framework, and zero npm dependencies.

## Run it

```bash
npm start
```

Then open the link it prints (**http://localhost:3000**). No `npm install` needed — the dev server uses only Node's built-in modules.

You can also just open `login-page/index.html` directly in a browser.

## Structure

```
├── package.json          # npm start
├── server.js             # ~60-line static dev server, no dependencies
└── login-page/
    ├── index.html        # semantic markup, inline SVG icons
    ├── style.css         # design tokens + 13 organised sections
    └── script.js         # 11 modules, no inline JS
```

## What's animated

**Background** — a drifting 7-stop gradient, a slow aurora veil, five blurred orbs on four different float paths, a parallax grid, and JS-generated particles rising with individual size, tint, speed and sway.

**Entrance** — a cinematic staggered timeline: background → logo (scale + rotate + glow) → card (rise, scale 0.95→1, de-blur) → title character-by-character → subtitle word-by-word → inputs → options → button.

**Card** — a rotating conic-gradient border, a glass reflection that sweeps across every few seconds, a ±4° 3D tilt that follows the pointer, and a shadow that shifts with the tilt.

**Inputs** — floating labels, a gradient underline that draws from the centre, icon and label colour transitions, a focus lift, and a Caps Lock hint on the password field.

**Interactions** — an animated checkmark that draws itself, an underline that grows left-to-right, a password eye that rotates as it swaps, a shine that travels the button, a pointer-positioned ripple, a masked conic spinner, and a success state with a drawn checkmark and a two-stage confetti burst.

## Accessibility

- Real `<label>` elements, `aria-live` error regions, `aria-pressed` on the password toggle, and `aria-label` preserving headings that get split into per-character spans
- Full keyboard operation with visible focus indicators throughout
- All body text meets WCAG AA (4.5:1); the button uses a deeper indigo gradient because the pastel one only reaches ~1.5:1 under white
- `prefers-reduced-motion: reduce` collapses every animation and skips particles, confetti and the pointer effects entirely

## Demo behaviour

Validation, loading and success are all client-side for demonstration — there's no backend. Email must be a valid format, password at least 6 characters. "Remember me" stores only the email address in `localStorage`, never the password.

## Browser support

Chrome, Edge, Safari 16.4+ and Firefox. The rotating border uses `@property`; where it's unsupported the border simply renders static.
