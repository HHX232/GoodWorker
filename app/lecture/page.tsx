import { cookies } from 'next/headers'
import { InfoSeo, infoMetadata } from '@/shared/lib/seo/InfoSeo'
import { LectureLanding } from '@/_pages/PublickPages/LectureLanding/LectureLanding'
import Footer from '@/widgets/Footer/Footer'
import { auth } from '../../auth'
import { LectureHome } from '@/widgets/Lecture/LectureHome/LectureHome'

export const generateMetadata = () => infoMetadata('lecture')

export default async function LecturePage() {
  const session = await auth()
  const guestFileUsed = !session && (await cookies()).get('lecture-preview-used')?.value === '1'
  return (
    <>
      <main id="lecture">
        <LectureHome guestFileUsed={guestFileUsed} userId={session?.user?.id ?? null} />
        <LectureLanding />
      </main>
      <InfoSeo tool="lecture" />
      <Footer />
    </>
  )
}
