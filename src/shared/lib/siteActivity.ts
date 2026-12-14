import { Prisma } from '@prisma/client'
import { prisma } from '@/shared/prisma/prisma'

export const SEED_EMAIL = 'teacher@seed.dev'

// Keep guest events (NULL) and hide historical activity of the demo account.
export const withoutSeed = Prisma.sql`NOT EXISTS (
  SELECT 1 FROM "Teacher" demo WHERE demo.id = "userId" AND lower(demo.email) = ${SEED_EMAIL}
)`

export async function recordSiteActivity(action: string, userId: string | null, audience = '', campaign = '') {
  try {
    await prisma.$executeRaw`
      INSERT INTO "SiteActivity" (action, audience, campaign, "userId")
      VALUES (${action}, ${audience}, ${campaign}, ${userId})
    `
    return true
  } catch (error) {
    console.error('Could not record site activity', error)
    return false
  }
}
