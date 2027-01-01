import type {Prisma} from '@prisma/client'
import {assertFolderDepthAllowed, assertNotUnderRestrictedFolder} from './storage'

// One submissions folder per assignment batch and a private leaf per pupil.
// Stable IDs link the existing tables without a migration or a client-supplied path.
export const homeworkFolder = (homeworkId: string) => 'hw-' + homeworkId
export const answerFolder = (assignmentId: string) => 'hw-answer-' + assignmentId

export async function makeHomeworkFolders(
  tx: Prisma.TransactionClient,
  work: {
    id: string
    teacherId: string
    title: string
    sendAt: Date | null
    dueAt: Date | null
    assignments: {id: string; studentId: string}[]
  },
  names: Map<string, string>
) {
  const {teacherId, title, assignments, sendAt, dueAt} = work
  const rootId = 'hw-root-' + teacherId
  await tx.tutorFolder.createMany({
    data: [{id: rootId, teacherId, name: 'Домашние задания'}],
    skipDuplicates: true
  })
  // A teacher might have moved or shared this container. In that case put
  // the new batch at the top level, never inherit an unrelated grant.
  await tx.$queryRaw`SELECT id FROM "TutorFolder" WHERE id = ${rootId} FOR UPDATE`
  const parent = await tx.tutorFolder.findFirst({
    where: {
      id: rootId,
      teacherId,
      parentId: null,
      ancestorIds: {isEmpty: true},
      allowStudentUpload: false,
      restrictedToStudentId: null,
      grants: {none: {}},
      links: {none: {}}
    }
  })
  if (parent) {
    await assertNotUnderRestrictedFolder(parent)
    assertFolderDepthAllowed(parent.ancestorIds)
  }
  const id = homeworkFolder(work.id)
  const ancestorIds = parent ? [parent.id] : []
  assertFolderDepthAllowed(ancestorIds)
  await tx.tutorFolder.create({
    data: {
      id,
      name: title,
      teacherId,
      parentId: parent?.id,
      ancestorIds,
      allowStudentUpload: true,
      submissionDeadline: dueAt
    }
  })
  // This parent is brand new in this transaction. Create all restricted
  // leaves together (same invariant as ensureStudentSubfolder for existing folders).
  await tx.tutorFolder.createMany({
    data: assignments.map((a) => ({
      id: answerFolder(a.id),
      teacherId,
      name: names.get(a.studentId) || 'Ученик',
      parentId: id,
      ancestorIds: [...ancestorIds, id],
      restrictedToStudentId: a.studentId
    }))
  })
  await tx.tutorFolderGrant.createMany({
    data: assignments.flatMap((a) =>
      [id, answerFolder(a.id)].map((folderId) => ({folderId, studentId: a.studentId, availableFrom: sendAt}))
    )
  })
}
