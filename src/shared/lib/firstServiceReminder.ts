import { prisma } from '@/shared/prisma/prisma'

const REMINDER_LOGIN = 2
const CLOSED = 5

export async function recordTeacherLogin(teacherId: string) {
  // Steps 2–4 are eligible, including pending counts from the old four-login rule.
  await prisma.$executeRaw`
    UPDATE "Teacher" AS teacher
    SET "firstServiceReminderStep" = CASE
      WHEN teacher."firstServiceReminderStep" = ${REMINDER_LOGIN - 1} AND EXISTS (
        SELECT 1 FROM "Service" WHERE "teacherId" = teacher.id
      ) THEN ${CLOSED}
      ELSE teacher."firstServiceReminderStep" + 1
    END
    WHERE teacher.id = ${teacherId} AND teacher."firstServiceReminderStep" < ${REMINDER_LOGIN}
  `
}

export async function claimFirstServiceReminder(teacherId: string) {
  const [reminder] = await prisma.$queryRaw<{ show: boolean }[]>`
    UPDATE "Teacher" AS teacher
    SET "firstServiceReminderStep" = ${CLOSED}
    WHERE teacher.id = ${teacherId} AND teacher."firstServiceReminderStep" >= ${REMINDER_LOGIN}
      AND teacher."firstServiceReminderStep" < ${CLOSED}
    RETURNING NOT EXISTS (
      SELECT 1 FROM "Service" WHERE "teacherId" = teacher.id
    ) AS show
  `
  return reminder?.show ?? false
}
