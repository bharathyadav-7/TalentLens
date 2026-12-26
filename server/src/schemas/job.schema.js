import { z } from 'zod';
import { normalizeSkillList } from '../utils/skills.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

const salaryRangeSchema = z
  .object({
    min: z.coerce.number().min(0, 'Minimum salary cannot be negative').optional(),
    max: z.coerce.number().min(0, 'Maximum salary cannot be negative').optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .min(3)
      .max(5)
      .default('INR'),
  })
  .refine(
    (s) => s.min === undefined || s.max === undefined || s.max >= s.min,
    { message: 'Maximum salary must be greater than or equal to minimum salary', path: ['max'] }
  );

const skillArraySchema = (minCount, maxCount) =>
  z
    .array(z.string().trim().min(1).max(60))
    .transform((items) => normalizeSkillList(items))
    .refine((items) => items.length >= minCount, {
      message: `Provide at least ${minCount} skill${minCount === 1 ? '' : 's'}`,
    })
    .refine((items) => items.length <= maxCount, {
      message: `Provide at most ${maxCount} skills`,
    });

const baseJobBody = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  company: z.string().trim().min(2, 'Company must be at least 2 characters').max(120),
  location: z.string().trim().min(2, 'Location must be at least 2 characters').max(120),
  workMode: z.enum(['onsite', 'hybrid', 'remote']).default('remote'),
  employmentType: z
    .enum(['full-time', 'part-time', 'internship', 'contract'])
    .default('full-time'),
  salaryRange: salaryRangeSchema.optional().nullable(),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters')
    .max(10000),
  requiredSkills: skillArraySchema(1, 40),
  niceToHaveSkills: skillArraySchema(0, 30).optional().default([]),
  minYearsExperience: z.coerce
    .number()
    .min(0, 'Minimum experience cannot be negative')
    .max(50, 'Minimum experience seems too high')
    .default(0),
  status: z.enum(['draft', 'open', 'closed']).default('open'),
});

export const jobIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid job identifier'),
  }),
});

export const createJobSchema = z.object({
  body: baseJobBody,
});

export const updateJobSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid job identifier'),
  }),
  body: baseJobBody
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

export const listJobsQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    workMode: z.enum(['onsite', 'hybrid', 'remote']).optional(),
    employmentType: z
      .enum(['full-time', 'part-time', 'internship', 'contract'])
      .optional(),
    skill: z.string().trim().max(60).optional(),
    maxExp: z.coerce.number().min(0).max(50).optional(),
    status: z.enum(['draft', 'open', 'closed']).optional(),
    sort: z
      .enum(['newest', 'oldest', 'exp_asc', 'exp_desc'])
      .optional()
      .default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(9),
  }),
});
