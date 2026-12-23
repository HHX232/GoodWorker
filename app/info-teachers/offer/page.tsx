import { tutorMetadata } from '../metadata'
import {TutorOffer} from '@/_pages/PublickPages/TutorInfo/Offer/TutorOffer'

export function generateMetadata() {
  return tutorMetadata('offer')
}

export default function Page() {
  return <TutorOffer />
}
