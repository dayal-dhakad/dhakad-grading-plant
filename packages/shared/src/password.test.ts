import { describe, expect, it } from 'vitest';
import { ChangePasswordSchema, ResetStaffPasswordSchema } from './password.js';
describe('password contracts', () => {
  it('accepts a valid password change', () => {
    expect(
      ChangePasswordSchema.safeParse({ currentPassword: 'OldPass12', newPassword: 'NewPass12' })
        .success,
    ).toBe(true);
  });
  it('rejects a short or unchanged new password', () => {
    expect(
      ChangePasswordSchema.safeParse({ currentPassword: 'OldPass12', newPassword: 'short' })
        .success,
    ).toBe(false);
    const unchanged = ChangePasswordSchema.safeParse({
      currentPassword: 'SamePass12',
      newPassword: 'SamePass12',
    });
    expect(unchanged.success).toBe(false);
    expect(unchanged.error?.issues[0]?.path).toEqual(['newPassword']);
  });
  it('rejects unknown fields on a staff reset', () => {
    expect(ResetStaffPasswordSchema.safeParse({ newPassword: 'NewPass12' }).success).toBe(true);
    expect(
      ResetStaffPasswordSchema.safeParse({ newPassword: 'NewPass12', role: 'ADMIN' }).success,
    ).toBe(false);
  });
});
