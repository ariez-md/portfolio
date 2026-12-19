import { defineCollection, z } from 'astro:content';
import { glob, file } from 'astro/loaders';

/* One Markdown file per project = one card on the home page and /projects.
   `href` points at a showcase page inside this site (e.g. the listening
   feature), `demo` at the deployed app, `repo` at the source. */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string().max(200),
    year: z.number().int(),
    stack: z.array(z.string()).default([]),
    status: z.enum(['live', 'wip', 'archived']).default('wip'),
    repo: z.string().url().optional(),
    demo: z.string().url().optional(),
    href: z.string().startsWith('/').optional(),
    featured: z.boolean().default(false),
    order: z.number().default(0),
  }),
});

/* The answers the site publishes. `npm run data` recomputes this file from
   data/listening.db, so the deployed site never runs SQL. */
const stats = defineCollection({
  loader: file('./src/content/listening/stats.json'),
  schema: z.object({
    id: z.literal('listening'),
    generatedAt: z.string(),
    empty: z.boolean().optional(),
    totals: z
      .object({
        plays: z.number(),
        hours: z.number(),
        songs: z.number(),
        artists: z.number(),
        firstPlay: z.string(),
        lastPlay: z.string(),
      })
      .optional(),
    topArtists: z
      .array(z.object({ name: z.string(), plays: z.number(), hours: z.number() }))
      .optional(),
    topSongs: z
      .array(z.object({ name: z.string(), artist: z.string(), plays: z.number() }))
      .optional(),
    byYear: z
      .array(z.object({ year: z.string(), plays: z.number(), songs: z.number(), artists: z.number() }))
      .optional(),
    byHour: z.array(z.number()).optional(),
    byWeekday: z.array(z.number()).optional(),
    byIntent: z
      .array(z.object({ intent: z.string(), plays: z.number(), share: z.number() }))
      .optional(),
    medianGapSeconds: z.number().optional(),
  }),
});

export const collections = { projects, stats };