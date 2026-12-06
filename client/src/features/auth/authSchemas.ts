// Form validation for login and register, matching the API's rules
// (server/src/schemas/auth.schemas.ts). Checking in the browser gives instant
// feedback; the server still checks again, because anyone can call the API directly.
import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email')
  .pipe(z.email('Enter a valid email address'));

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});

export const registerFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(50, 'Use 50 characters or fewer'),
  email: emailSchema,
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    // Same limit as the server: bcrypt only reads the first 72 bytes.
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'This password is too long'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
