import { createHash, randomBytes } from 'node:crypto';
import { Role } from '@prisma/client';
import argon2 from 'argon2';
import { env } from '../../config/env.js';
import { prisma } from '../../shared/database/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { ChangePasswordInput } from '@dhakad/shared';
import type { LoginInput } from './auth.schemas.js';

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,p=4,t=3$1tvUIwcKJkm3gKtbJUUzNQ$Ds5HY11SHqLunl4Z9Fod90PSnjex0Alspxw3LiSK8Tw';
export const SESSION_COOKIE_NAME = 'dhakad_session';
export type AuthUser = { id: string; mobile: string; name: string; role: Role };
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const publicUser = (user: AuthUser): AuthUser => ({
  id: user.id,
  mobile: user.mobile,
  name: user.name,
  role: user.role,
});

export const login = async (input: LoginInput) => {
  const user = await prisma.user.findUnique({ where: { mobile: input.mobile } });
  const passwordValid = await argon2
    .verify(user?.passwordHash ?? DUMMY_PASSWORD_HASH, input.password)
    .catch(() => false);
  if (!user || !passwordValid || !user.isActive)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Mobile number or password is incorrect');
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId: user.id, expiresAt },
  });
  return { token, expiresAt, user: publicUser(user) };
};

export const authenticate = async (token: string | undefined): Promise<AuthUser> => {
  if (!token) throw new AppError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  if (!/^[A-Za-z0-9_-]{43}$/.test(token))
    throw new AppError(401, 'SESSION_INVALID', 'Session is invalid or expired');
  const now = new Date();
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= now || !session.user.isActive)
    throw new AppError(401, 'SESSION_INVALID', 'Session is invalid or expired');
  await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
  return publicUser(session.user);
};

export const logout = async (token: string | undefined) => {
  if (!token) return;
  await prisma.session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

// Signs the user out of every other device but keeps the session that made the change.
export const changePassword = async (
  userId: string,
  currentToken: string | undefined,
  input: ChangePasswordInput,
) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const currentValid = await argon2
    .verify(user.passwordHash, input.currentPassword)
    .catch(() => false);
  if (!currentValid)
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect', [
      { path: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentToken ? { tokenHash: { not: hashToken(currentToken) } } : {}),
      },
      data: { revokedAt: new Date() },
    }),
  ]);
};
