# RepNest

A free gym and diet tracker for the web. Answer a few questions and get a calorie target, a 7-day diet plan and a workout plan that fit your goal and your gym days.

## What it does

- **Calorie target:** maintenance calories, protein, carbs and fat for losing fat, building muscle, both, or staying the same. Also a BMI calculator.
- **Diet plan:** 7 days of home-style meals for pure veg, eggetarian or non-veg, with food before and after your workout. 121 recipes, meal swaps, and recipes of your own.
- **Food log:** log what you really ate, from the plan, a food list or your own numbers. RepNest can suggest a change to your calories from your progress.
- **Meal photos and calorie estimates:** an AI lists the foods in a photo, or estimates a food by its name. You check the result before anything is saved.
- **Workouts:** a weekly plan for the gym, dumbbells or home, a log for sets, weights and cardio, moving missed workouts, and progress charts.
- **Exercise library:** 179 exercises with steps, common mistakes, a muscle drawing and videos.
- **Demo:** try everything with made-up people at `/demo`.

People make a free account before they set up a plan, so their data is on all their devices. The demo, the BMI calculator and the recipes work without one. If you run RepNest without connecting accounts, everything works and stays in the browser.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Open http://localhost:3000. Everything except accounts, meal photos and calorie estimates works without any setup.

## Accounts and AI (optional)

Copy `.env.example` to `.env.local` and fill in what you need.

- **Accounts** use [Supabase](https://supabase.com). [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md) explains every step.
- **Meal photos and calorie estimates** use Cloudflare Workers AI and need accounts to be on. The Cloudflare token stays on the server. Never commit it, and never give it a name that starts with `NEXT_PUBLIC_`.

Both have free plans, so there are limits. Each person gets 5 photos and 10 estimates a day. The day starts again at 00:00 UTC.

## Checks

```
npm test
npm run typecheck
npm run build
npm run check-videos
```

`check-videos` asks YouTube whether every exercise video is still available.

## Built with

Next.js, React, TypeScript, Three.js (home page only), Supabase and Cloudflare Workers AI.

## Please note

RepNest is for adults aged 18 and over. Its numbers are estimates, not medical advice.
