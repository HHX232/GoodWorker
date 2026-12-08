import { prisma } from '@/shared/prisma/prisma'

const REMINDER_VISIT = 2
const CLOSED = 5

export async function recordTeacherProfileVisit(teacherId: string) {
  // Retain the completed marker and accept pending counts from the old sign-in rule.
  const [reminder] = await prisma.$queryRaw<{ show: boolean }[]>`
    UPDATE "Teacher" AS teacher
    SET "firstServiceReminderStep" = CASE
      WHEN teacher."firstServiceReminderStep" >= ${REMINDER_VISIT - 1} THEN ${CLOSED}
      ELSE teacher."firstServiceReminderStep" + 1
    END
    WHERE teacher.id = ${teacherId} AND teacher."firstServiceReminderStep" < ${CLOSED}
    RETURNING teacher."firstServiceReminderStep" = ${CLOSED} AND NOT EXISTS (
      SELECT 1 FROM "Service" WHERE "teacherId" = teacher.id
    ) AS show
  `
  return reminder?.show ?? false
}
