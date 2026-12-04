import { prisma } from '@/shared/prisma/prisma'

const REMINDER_LOGIN = 4
const CLOSED = REMINDER_LOGIN + 1

export async function recordTeacherLogin(teacherId: string) {
  // Steps 0–3 count sign-ins, 4 is ready to show, 5 is finished.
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
    WHERE teacher.id = ${teacherId} AND teacher."firstServiceReminderStep" = ${REMINDER_LOGIN}
    RETURNING NOT EXISTS (
      SELECT 1 FROM "Service" WHERE "teacherId" = teacher.id
    ) AS show
  `
  return reminder?.show ?? false
}
