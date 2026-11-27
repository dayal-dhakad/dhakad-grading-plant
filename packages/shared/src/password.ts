import { z } from 'zod';

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must not exceed 128 characters');
export const ChangePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: PasswordSchema,
  })
  .refine((input) => input.currentPassword !== input.newPassword, {
    path: ['newPassword'],
    message: 'New password must be different from the current password',
  });
export const ResetStaffPasswordSchema = z.strictObject({ newPassword: PasswordSchema });
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
export type ResetStaffPasswordInput = z.infer<typeof ResetStaffPasswordSchema>;
