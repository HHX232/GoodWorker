import { cookies } from 'next/headers'
import { TUTOR_COOKIE, tutorGroup } from '@/shared/lib/tutorExperiment'
import Header from '@/widgets/BaseUI/Header/Header'
import LessonPage, { metadata as lessonMetadata } from './lesson/page'
import OfferPage, { metadata as offerMetadata } from './offer/page'
import { BoardEntry } from './BoardEntry'

async function isLesson() {
  return tutorGroup((await cookies()).get(TUTOR_COOKIE)?.value) === 'lesson'
}

export async function generateMetadata() {
  return await isLesson() ? lessonMetadata : offerMetadata
}

export default async function TutorPage() {
  if (await isLesson()) return <><LessonPage /><BoardEntry /></>
  return <><Header tutorOffer /><OfferPage /></>
}
