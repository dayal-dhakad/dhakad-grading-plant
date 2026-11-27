import 'dotenv/config';
import { IndianMobileSchema } from '@dhakad/shared';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { z } from 'zod';

// Server-only recovery: sets a new password for an existing user and signs them out everywhere.
const input = z
  .strictObject({
    mobile: IndianMobileSchema,
    password: z.string().min(8).max(128),
  })
  .parse({
    mobile: process.env.RESET_USER_MOBILE,
    password: process.env.RESET_USER_PASSWORD,
  });

const prisma = new PrismaClient();
try {
  const user = await prisma.user.findUnique({ where: { mobile: input.mobile } });
  if (!user) throw new Error('No user exists with that mobile number');
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  const [, revoked] = await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  console.log(
    `Password reset for ${user.role.toLowerCase()} ${user.mobile}; ${revoked.count} session(s) signed out`,
  );
  if (!user.isActive)
    console.log('Warning: this user is deactivated and still cannot sign in until reactivated');
} finally {
  await prisma.$disconnect();
}
