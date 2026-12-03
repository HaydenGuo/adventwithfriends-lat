# Advent With Friends — Free Online Advent Calendar for Friends

**Live Website:** [https://adventwithfriends.lat](https://adventwithfriends.lat/)

Create a **100% free, collaborative 24-window online Advent calendar** that your friends fill with warm surprise notes—with **zero sign-up required**. Share a single link or 10-character code, let friends light up dark winter windows, and open one message each day from December 1 to December 24 in your chosen time zone.

---

## Live Pages & Quick Links

- **Create a Calendar:** [https://adventwithfriends.lat/](https://adventwithfriends.lat/)
- **Open a Calendar With a 10-Character Code:** [https://adventwithfriends.lat/code](https://adventwithfriends.lat/code)
- **24 Copy-Ready Advent Calendar Message Ideas:** [https://adventwithfriends.lat/advent-calendar-messages](https://adventwithfriends.lat/advent-calendar-messages)
- **How Our Online Advent Calendar Works (Guide & Rules):** [https://adventwithfriends.lat/blog/how-our-online-advent-calendar-works](https://adventwithfriends.lat/blog/how-our-online-advent-calendar-works)
- **What Is a Friends Online Advent Calendar?:** [https://adventwithfriends.lat/blog/what-is-a-friends-online-advent-calendar](https://adventwithfriends.lat/blog/what-is-a-friends-online-advent-calendar)
- **Blog:** [https://adventwithfriends.lat/blog](https://adventwithfriends.lat/blog)

---

## Features

- **24 Cozy Winter Windows:** Pick from three original house facades—**Brick Dusk**, **Pine Cabin**, and **Frost Stone**—complete with twinkling roof garland lights, gentle snowfall, and optional synthesized winter music.
- **100% Free & No Login Required:** Start a calendar in under 30 seconds and let friends leave notes without creating an account.
- **Link + 10-Character Code Sharing:** Works smoothly even in social apps that block clickable external links.
- **Timezone-Locked Daily Surprises:** Notes stay sealed on the server until midnight (`00:00`) on each December day in the calendar's configured time zone.
- **Private Owner Recovery Code:** Restore owner controls on a new browser or device anytime via `/recover`.
- **Copy-Ready Message Prompts:** Built-in inspiration drawer and dedicated 24-message ideas library for friends who aren't sure what to write.

---

## Tech Stack

- **Runtime & Storage:** Cloudflare Workers + Cloudflare D1 (SQLite)
- **Frontend:** Vanilla HTML, CSS, and JavaScript (zero heavy framework overhead, fast SSR + progressive hydration)
- **Local Development:** Node.js 24 (`node:sqlite` for local D1 emulation)

---

## Local Development

```bash
# Run local dev server (http://127.0.0.1:8788)
npm run dev

# Run API, gateway, and SEO tests
npm test
```

---

## Contact

Questions, feedback, or takedown requests: `contact@adventwithfriends.lat`
Website: [https://adventwithfriends.lat](https://adventwithfriends.lat/)
