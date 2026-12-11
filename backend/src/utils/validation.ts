import { z } from 'zod';

const emailSchema = z
  .string({ required_error: 'Email is required.' })
  .trim()
  .min(1, 'Email is required.')
  .max(255, 'Email must not exceed 255 characters.')
  .email('Please enter a valid email address.')
  .transform((v) => v.toLowerCase());

export const strongPasswordSchema = z
  .string({ required_error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

export const registerSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required.' })
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must not exceed 120 characters.'),
  email: emailSchema,
  password: strongPasswordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(128, 'Password must not exceed 128 characters.'),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z
    .string({ required_error: 'Reset token is required.' })
    .trim()
    .min(16, 'Invalid reset token format.')
    .max(512, 'Invalid reset token format.'),
  newPassword: strongPasswordSchema,
});

export const verifyEmailSchema = z.object({
  token: z
    .string({ required_error: 'Verification token is required.' })
    .trim()
    .min(16, 'Invalid verification token format.')
    .max(512, 'Invalid verification token format.'),
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});
