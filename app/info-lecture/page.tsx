import {InfoSeo, infoMetadata} from '@/shared/lib/seo/InfoSeo'
import { LectureLanding } from '@/_pages/PublickPages/LectureLanding/LectureLanding'
import Footer from '@/widgets/Footer/Footer'

export const generateMetadata = () => infoMetadata('lecture')

export default async function LectureInfoPage() {
  return (
    <>
      <LectureLanding />
      <InfoSeo tool="lecture" />
      <Footer />
    </>
  )
}
