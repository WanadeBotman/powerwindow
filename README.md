<p align="center">
  <img src="public/favicon.svg" width="72" height="72" alt="PowerWindow logo">
</p>

<h1 align="center">PowerWindow</h1>

<p align="center">
  A load-shedding planner for Johannesburg. Pick your area, tell it about your battery,<br>
  and see whether your backup lasts through every outage this week.
</p>

<p align="center">
  <a href="https://powerwindow.netlify.app"><b>Live demo</b></a>
</p>

![PowerWindow on desktop](docs/screenshot-desktop.png)

## What it does

Load-shedding schedules tell you *when* the power goes off. They don't tell you whether your inverter, UPS or power station will last, or when to run the washing machine. PowerWindow answers both.

- **Any area in Joburg.** Search hundreds of suburbs and townships across the city, or type in your own.
- **Your actual battery.** Enter its capacity, charge rate and the reserve you keep back, or pick a common setup.
- **Your appliances.** Mark each one as running on battery or needing grid time. A load meter shows how much headroom you have.
- **Day and week view.** A timeline shows power on and off, your battery level through the day, and when it would run empty.
- **Suggested run times.** Heavy appliances get placed in grid-on windows, finishing at least 15 minutes before the next outage, so they never run on battery.
- **Stage preview.** Switch between stages 1 to 8 to see how your week changes before Eskom announces it.
- **Copy the plan.** Share today's plan as plain text.

<p align="center">
  <img src="docs/screenshot-phone.png" width="320" alt="PowerWindow on a phone in dark mode">
</p>

## How the planner works

For each day the planner steps the battery through 24 hours. It charges at your charge rate whenever the grid is on and drains at your backup load during each outage, stopping at the reserve you set. From that it works out:

- whether each outage is covered, and if not, how many minutes short you are
- the lowest the battery gets each day
- the most load your battery could carry through every outage (the meter's limit)
- where heavy appliances fit without getting in the way of recharging

All times are South African time (SAST, UTC+2), whatever time zone the browser is in. The logic lives in [`src/lib/planner.ts`](src/lib/planner.ts) and [`src/lib/time.ts`](src/lib/time.ts) and is covered by unit tests.

## Demo mode and live mode

Out of the box PowerWindow runs in **demo mode**: schedules come from a generated sample that follows the shape of real stage rotations. It needs no keys or server, which is what the GitHub Pages build uses.

**Live mode** (in progress) reads real schedules from the [EskomSePush API](https://eskomsepush.gumroad.com/l/api) through a Supabase Edge Function, so the API token never reaches the browser, and saves each user's area, battery and appliances to their account. To try it, copy `.env.example` to `.env` and fill in your Supabase project URL and anon key. Without those values the app stays in demo mode.

## Built with

- [React 19](https://react.dev) and [TypeScript](https://www.typescriptlang.org) in strict mode
- [Vite](https://vite.dev) for the dev server and build
- [Supabase](https://supabase.com) for sign-in and saved profiles (live mode)
- [Vitest](https://vitest.dev) for tests and [oxlint](https://oxc.rs) for linting
- Plain CSS with design tokens, light and dark themes, and reduced-motion support. No UI framework

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/WanadeBotman/powerwindow.git
cd powerwindow
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests |
| `npm run lint` | Lint the code |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |

## Deployment

The live site is hosted on [Netlify](https://www.netlify.com), using the settings in [`netlify.toml`](netlify.toml).

The repository also includes [a GitHub Pages workflow](.github/workflows/deploy.yml) that lints, tests, builds and publishes `dist/` on every push to `main`. To use it in a fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.

## Project layout

```
src/
  App.tsx              page layout, day and week views
  components/          area search, battery, appliances, timeline, footer
  lib/
    planner.ts         battery simulation and run-time planning
    time.ts            SAST time helpers
    demo.ts            generated sample schedules
    source.ts          demo or live schedule source
    joburg.ts          Johannesburg area list
public/
  404.html             custom not-found page
```

## Licence

[MIT](LICENSE) © Wanade Botman
