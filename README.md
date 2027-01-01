# Keep dreaming

A personal dashboard for 2027 goals and daily habits. Log minutes with one click and watch a route climb a mountain as the year goes by. The interface is in Spanish.

**Live:** https://tenmm2.github.io/keep-dreaming/

![Dashboard with sample data](docs/screenshot.webp)

## Features

- **Daily score out of 100:** 70 points for the two goals and 30 for the daily routine.
- **Any day:** browse and correct past days. Each day keeps the targets it had, so changing a goal never rewrites history.
- **Responsive visuals:** progress ring, seven-day chart, and a book and a shield that fill up.
- **Yearly goal:** a route over a mountain ridge, 300 hours by default.
- **Backup:** export and import all data as a validated JSON file.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

Goals are edited from **Ajustes** (Settings). Routine tasks are edited at the top of `app.js`; keep the `id` values, because saved data depends on them.

## How it works

Plain HTML, CSS and JavaScript, with no dependencies.

- Data lives in the browser's `localStorage` and never leaves the device. Each browser and each address has its own data, so use export and import to move it.
- The mountains were generated with code, not photographed. The route was computed from the same 3D terrain, which is why it follows the ridge.
- Animations are turned off when the system asks for reduced motion.
- `vercel.json` sets a strict Content Security Policy for deployment on Vercel.

Tested in Chrome, Firefox and WebKit.
