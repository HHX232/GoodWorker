import type {Metadata} from 'next'
import {TutorOffer} from '@/_pages/PublickPages/TutorInfo/Offer/TutorOffer'

export const metadata: Metadata = {
  title: 'Бесплатное размещение для репетиторов',
  description: 'Покажите ученикам предмет, длительность и цену занятия. Разместите предложение и проводите уроки на доске с видеосвязью бесплатно.'
}

export default function Page() {
  return <TutorOffer />
}
