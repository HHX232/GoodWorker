import { prisma } from '@/shared/prisma/prisma'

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
