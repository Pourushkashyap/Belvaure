import { z } from "zod";

const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long");

export const registerSchema = z.object({
  body: z.object({
    username: z.string().trim().min(3).max(30),
    fullName: z.string().trim().max(60).optional().default(""),
    email: z.string().trim().email(),
    password,
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  }),
});

export const refreshSchema = z.object({ body: z.any().optional() });

export const forgotPasswordSchema = z.object({
  body: z.object({ email: z.string().trim().email() }),
});

export const resetPasswordSchema = z.object({
  body: z.object({ token: z.string().min(10), password }),
});

export const changePasswordSchema = z.object({
  body: z.object({ currentPassword: z.string().min(1), newPassword: password }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    fullName: z.string().trim().max(60).optional(),
    username: z.string().trim().min(3).max(30).optional(),
    phone: z.string().trim().max(15).optional(),
  }),
});
