import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const writing = defineCollection({
  loader: glob({ base: "./src/content/writing", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    topics: z.array(z.string()).default([]),
    image: z.object({
      path: z.string(),
      alt: z.string(),
    }),
    heroImage: z
      .object({
        src: z.string(),
        webpSrcSet: z.string(),
        darkSrc: z.string(),
        darkWebpSrcSet: z.string(),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        alt: z.string(),
      })
      .optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { writing };
