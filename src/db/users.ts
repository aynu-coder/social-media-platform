import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';
import { generateAnonymousAlias, slugify } from '../utils/security.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  picture?: string
) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      if (email && email !== existing[0].email) {
        const [updated] = await db
          .update(users)
          .set({ email })
          .where(eq(users.uid, uid))
          .returning();
        return updated;
      }
      return existing[0];
    }

    const baseName = displayName?.trim() || email.split('@')[0] || 'Member';
    const baseUsername = slugify(baseName) || 'member';
    const uniqueSuffix = uid.slice(0, 5).toLowerCase();
    const candidateUsername = `${baseUsername}-${uniqueSuffix}`;

    const personalInvite = `HC-${uniqueSuffix.toUpperCase()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        username: candidateUsername,
        fullName: baseName,
        avatarUrl: picture || '',
        anonymousAlias: generateAnonymousAlias(),
        themeColor: 'coral',
        verificationMethod: 'pending',
        verificationStatus: 'pending',
        inviteCode: personalInvite,
        onboardingComplete: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to load user profile. Please try again.', { cause: error });
  }
}
