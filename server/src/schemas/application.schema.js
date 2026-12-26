import { z } from 'zod';
import { ALL_STAGES } from '../utils/statusTransitions.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const applySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid job identifier'),
  }),
  body: z
    .object({
      coverNote: z.string().trim().max(1000).optional().default(''),
    })
    .optional()
    .default({ coverNote: '' }),
});

export const applicationIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid application identifier'),
  }),
});

export const updateApplicationStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid application identifier'),
  }),
  body: z.object({
    status: z.enum(ALL_STAGES, {
      errorMap: () => ({ message: 'Invalid application status' }),
    }),
    note: z.string().trim().max(500).optional().default(''),
  }),
});

export const undoApplicationStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid application identifier'),
  }),
  body: z
    .object({
      note: z.string().trim().max(500).optional().default(''),
    })
    .optional()
    .default({ note: '' }),
});

export const updateRecruiterNotesSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid application identifier'),
  }),
  body: z.object({
    recruiterNotes: z.string().trim().max(2000).default(''),
  }),
});
