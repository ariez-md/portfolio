---
title: VisionQuest
summary: A task tracker that plays like a game - quests earn XP, a runner advances a journey trail, streaks survive the day.
year: 2026
stack: ['React 19', 'Vite', 'Express', 'MongoDB']
status: live
repo: https://github.com/ariez-md/VisionQuest
demo: https://vision-quest-plum.vercel.app
featured: true
order: 1
---

A to-do list gets abandoned because nothing about it changes until the list is empty.
VisionQuest makes the work itself the reward: finished quests pay XP, levels unlock
runners, and the runners move down a trail.

Roughly 20,000 lines across a React client and an Express API, with a 31,000-character
integration suite covering the game rules.

## What it does

Quests come in three rhythms, daily, weekly and one-time, each with its own XP band.
Completing one pushes a canvas runner along a metre-based journey, which is the part
that makes progress visible before the list is done.

## The rules are the hard part

XP pays out against a soft cap of 150 and a hard cap of 300 per day. The soft cap
hands over full value until the cap, then half value into the margin above it. Without
that, a single batch of easy dailies outranks weeks of hard work, and the whole
progression stops meaning anything.

Streaks are the other half. They track consecutive active days rather than
consecutive completions, so opening the app and failing a quest keeps the habit alive
while a missed day actually costs something.

## Details that took longer than expected

**Six runners, three ways to buff.** Characters carry an XP, distance or shield buff,
so the reward for unlocking one has to land in three different places in the rules
rather than one.

**Rare drops are capped per day.** Random rewards with no ceiling quietly break the
economy, so collectibles are throttled and rarity-ranked.

**Events group quests.** A trip is a checklist plus a photo album plus per-item
progress, which is a different shape from a task list and needed its own model.

## What I'd change

The demo is a real account seeded with history, not a canned tour. Render's free tier
sleeps, so a cold start means the first click waits around fifty seconds. Keeping the
API warm matters more than another feature here.
