import { z } from 'zod';

const GMAIL_REGEX = /^[a-z0-9._%+-]+@gmail\.com$/;

export const gmailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address')
  .max(254)
  .refine((val) => GMAIL_REGEX.test(val), {
    message: 'Only @gmail.com email addresses are allowed',
  });

export const strongPasswordSchema = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(64, 'Password must be at most 64 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

export const otpCodeSchema = z
  .string({ required_error: 'Verification code is required' })
  .trim()
  .regex(/^\d{6}$/, 'Verification code must be a 6-digit number');

export const registerSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be at most 100 characters'),
    email: gmailSchema,
    password: strongPasswordSchema,
    role: z.enum(['candidate', 'recruiter'], {
      errorMap: () => ({ message: 'Role must be candidate or recruiter' }),
    }),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email('Please provide a valid email address')
      .transform((val) => val.toLowerCase()),
    password: z
      .string({ required_error: 'Password is required' })
      .min(1, 'Password is required'),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    email: gmailSchema,
    code: otpCodeSchema,
  }),
});

export const emailOnlySchema = z.object({
  body: z.object({
    email: gmailSchema,
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    email: gmailSchema,
    code: otpCodeSchema,
    newPassword: strongPasswordSchema,
  }),
});
