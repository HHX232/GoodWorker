import {TutorTools} from '@/_pages/PublickPages/LandingPage/TutorTools'
import {Demo} from '@/_pages/PublickPages/TutorInfo/Lesson/Demo'
import {Notes} from '@/_pages/PublickPages/TutorInfo/Lesson/Notes'
import { tutorMetadata } from '../metadata'
import {TutorOffer} from '@/_pages/PublickPages/TutorInfo/Offer/TutorOffer'

export function generateMetadata() {
  return tutorMetadata('offer')
}

export default function Page() {
  return (
    <TutorOffer>
      <Demo notes={<Notes />} />
      <TutorTools />
    </TutorOffer>
  )
}
