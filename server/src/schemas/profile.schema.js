import { z } from 'zod';
import { normalizeSkillList } from '../utils/skills.js';

const educationItemSchema = z.object({
  degree: z.string().trim().max(160).default(''),
  institution: z.string().trim().max(160).default(''),
  field: z.string().trim().max(120).optional().default(''),
  year: z.string().trim().max(20).optional().default(''),
  details: z.string().trim().max(400).optional().default(''),
});

const experienceItemSchema = z.object({
  title: z.string().trim().max(120).default(''),
  company: z.string().trim().max(120).optional().default(''),
  duration: z.string().trim().max(80).optional().default(''),
  durationMonths: z.coerce.number().int().min(0).max(480).optional().default(0),
  description: z.string().trim().max(2000).optional().default(''),
});

const projectItemSchema = z.object({
  title: z.string().trim().max(140).default(''),
  description: z.string().trim().max(2000).optional().default(''),
  technologies: z
    .array(z.string().trim().min(1).max(60))
    .max(30)
    .optional()
    .default([])
    .transform((items) => normalizeSkillList(items)),
});

export const updateProfileSchema = z.object({
  body: z.object({
    headline: z.string().trim().max(120).optional().default(''),
    summary: z.string().trim().max(2000).optional().default(''),
    skills: z
      .array(z.string().trim().min(1).max(60))
      .max(80)
      .default([])
      .transform((items) => normalizeSkillList(items)),
    yearsOfExperience: z.coerce
      .number()
      .min(0, 'Years of experience cannot be negative')
      .max(60, 'Years of experience must be 60 or less')
      .default(0),
    education: z.array(educationItemSchema).max(15).default([]),
    experience: z.array(experienceItemSchema).max(20).default([]),
    projects: z.array(projectItemSchema).max(20).default([]),
  }),
});
