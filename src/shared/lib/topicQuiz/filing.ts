import type {Prisma} from '@prisma/client'
import {prisma} from '@/shared/prisma/prisma'
import {type LectureUser} from '@/shared/lib/lecture/access'
import {DriveError, ensureLecturesFolder, isStudentVipActive} from '@/shared/lib/studentDrive/drive'
import {hasStorageAccess} from '@/shared/lib/tutorFiles/access'
import {ensureTutorRootFolder, fileName, saveLectureDocx} from '@/shared/lib/lecture/saveToFiles'
import {lectureToDocx} from '@/shared/lib/lecture/docx'
import type {PMNode} from '@/shared/lib/lecture/markdownToDoc'
import {levels, type Test, type SaveState} from './model'

const paragraph = (text: string, bold = false): PMNode => ({
  type: 'paragraph',
  content: [{type: 'text', text, ...(bold ? {marks: [{type: 'bold'}]} : {})}]
})
export function quizDocument(test: Test): PMNode {
  const {questions} = test
  const letter = (index: number) => 'ABCD'[index]
  return {
    type: 'doc',
    content: [
      paragraph(levels[test.level] + ' · Вопросов — ' + questions.length + ' · Один правильный ответ'),
      ...questions.flatMap(({text, options}, i) => [
        paragraph(i + 1 + '. ' + text, true),
        ...options.map((option, j) => paragraph(letter(j) + ') ' + option))
      ]),
      {type: 'heading', attrs: {level: 2}, content: [{type: 'text', text: 'Ответы и пояснения'}]},
      ...questions.map((q, i) =>
        paragraph(i + 1 + '. ' + letter(q.answer) + ') ' + q.options[q.answer] + ' — ' + q.why)
      )
    ]
  }
}

export async function downloadTest(test: Test) {
  const bytes = await lectureToDocx(quizDocument(test), test.topic, 'GoodWorker')
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition':
        'attachment; filename="test.docx"; filename*=UTF-8\'\'' +
        encodeURIComponent(fileName('Тест — ' + test.topic, new Date())),
      'Cache-Control': 'private, no-store'
    }
  })
}

// The editor's document and the saved file are linked in exactly the same way
// as exported lecture notes. A retry updates the same file, never another owner's.
export async function fileQuiz(id: string, test: Test, user: LectureUser): Promise<SaveState> {
  const owner = {ownerRole: user.role, ownerId: user.id}
  const acquired = await prisma.topicQuiz.updateMany({
    where: {
      id,
      ...owner,
      stage: 'ready',
      OR: [
        {saveState: {in: ['pending', 'failed', 'access', 'quota']}},
        {saveState: 'saving', updatedAt: {lt: new Date(Date.now() - 5 * 60_000)}}
      ]
    },
    data: {saveState: 'saving'}
  })
  if (!acquired.count) {
    const row = await prisma.topicQuiz.findFirst({where: {id, ...owner}, select: {saveState: true}})
    return row?.saveState === 'saved' ? 'saved' : 'saving'
  }
  let saveState: SaveState = 'saved'
  try {
    const student = user.role === 'STUDENT'
    const allowed = user.isAdmin || (student ? await isStudentVipActive(user.id) : await hasStorageAccess(user.id))
    if (!allowed) saveState = 'access'
    else {
      const title = 'Тест — ' + test.topic
      const doc = quizDocument(test)
      const folderId = student
        ? await ensureLecturesFolder(user.id, 'Тесты')
        : await ensureTutorRootFolder(user.id, 'Тесты')
      const bytes = await lectureToDocx(doc, title, 'GoodWorker')
      const lecture = await prisma.lectureNote.upsert({
        where: {id, ...owner},
        update: {},
        create: {id, ...owner, status: 'READY', title, docJson: doc as unknown as Prisma.InputJsonValue},
        select: {id: true, fileId: true, createdAt: true}
      })
      if (!lecture.fileId)
        await saveLectureDocx({
          lecture,
          ownerId: user.id,
          role: user.role,
          folderId,
          bytes,
          name: fileName(title, lecture.createdAt)
        })
    }
  } catch (e) {
    saveState = e instanceof DriveError && e.code === 'QUOTA_EXCEEDED' ? 'quota' : 'failed'
    console.error('[topic-quiz] filing failed', id, e instanceof Error ? e.name : 'unknown')
  }
  await prisma.topicQuiz.update({where: {id, ...owner}, data: {saveState}})
  return saveState
}
