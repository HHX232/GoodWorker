import { profileVariant } from '@/shared/lib/profileVariant'
import { prisma } from '@/shared/prisma/prisma'
import { getTeacherCallStats } from '@/shared/lib/videoRoom/getTeacherCallStats'
import { resolveTeacherCategories } from '@/shared/utils/resolveRootCategory'
import { TeacherPublicProfile } from '@/_pages/TeacherPublicProfile/TeacherPublicProfile'
import { StudentPublicProfile } from '@/_pages/StudentPublicProfile/StudentPublicProfile'
import { notFound } from 'next/navigation'
import { auth } from '../../../../auth'
import { getLocale, getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

interface Props { params: Promise<{ id: string }>; searchParams: Promise<{profileVariant?:string}> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const t = await getTranslations('PageTitles')
  try {
    const [teacher, student] = await Promise.all([
      prisma.teacher.findUnique({ where: { id }, select: { name: true } }),
      prisma.student.findUnique({ where: { id }, select: { name: true } }),
    ])
    const name = teacher?.name ?? student?.name
    if (name) return { title: name }
  } catch {}
  return { title: t('teacherPublicProfile') }
}

export default async function UserPublicPage({ params, searchParams }: Props) {
  const { id } = await params
  const session = await auth()

  // ── Try teacher first ──
  const teacher = await prisma.teacher.findUnique({
    where: { id },
    select: {
      name: true,
      avatarUrl: true,
      isVip: true,
      createdAt: true,
      langCode: true,
      languages: true,
      bio: true,
      coverPhotoUrl: true,
      socialLinks: true,
      serviceLabels: true,
      pasportConfirmed: true,
      categories: {
        select: {
          category: {
            select: {
              id: true,
              slug: true,
              translations: { select: { langCode: true, name: true } },
              parent: {
                select: {
                  id: true,
                  slug: true,
                  translations: { select: { langCode: true, name: true } },
                  parent: {
                    select: {
                      id: true,
                      slug: true,
                      translations: { select: { langCode: true, name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      _count: { select: { posts: true } },
    },
  })

  if (teacher) {
    const variantB = profileVariant(session?.user?.id, (await searchParams).profileVariant) === 'B'
    const student = variantB && session?.user?.role === 'STUDENT' ? session.user.id : null
    const [studentCount, { totalCalls: callCount, totalHours }, experiences, rating, pending] = await Promise.all([
      prisma.teacherStudent.count({ where: { teacherId: id } }),
      getTeacherCallStats(id),
      prisma.teacherExperience.findMany({
        where: { teacherId: id },
        select: { id: true, title: true, organization: true, yearFrom: true, yearTo: true, description: true, verifiedAt: true, documentUrls: true },
        orderBy: { yearFrom: 'desc' },
      }),
      variantB ? prisma.teacherReview.aggregate({
        where: { teacherId: id }, _avg: { stars: true }, _count: true,
      }) : null,
      student ? prisma.serviceBooking.findMany({
        where: {studentId:student, status:'PENDING', service:{teacherId:id}}, select:{serviceId:true},
      }) : [],
    ])
    const categories = resolveTeacherCategories(teacher.categories).map(rc => rc.category)
    const locale = session?.user ? await getLocale() : teacher.langCode

    return (
      <TeacherPublicProfile
        teacherId={id}
        storefront={variantB ? {
          viewerId: session?.user?.id ?? '', student: !!student,
          rating: rating?._avg.stars ?? null, reviews: rating?._count ?? 0,
          experience: experiences[0]?.title,
          pending: pending.map(booking => booking.serviceId), languages: teacher.languages,
        } : undefined}
        name={teacher.name}
        avatarUrl={teacher.avatarUrl}
        isVip={teacher.isVip}
        createdAt={teacher.createdAt.toISOString()}
        studentCount={studentCount}
        postCount={teacher._count.posts}
        callCount={callCount}
        totalHours={totalHours}
        categories={categories}
        locale={locale}
        bio={teacher.bio}
        coverPhotoUrl={teacher.coverPhotoUrl}
        socialLinks={teacher.socialLinks as Record<string, string> | null}
        experiences={experiences.map(e => ({ ...e, verifiedAt: e.verifiedAt ? e.verifiedAt.toISOString() : null }))}
        serviceLabels={teacher.serviceLabels}
        identityConfirmed={teacher.pasportConfirmed ?? false}
      />
    )
  }

  // ── Try student ──
  const student = await prisma.student.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      createdAt: true,
      lastSeenAt: true,
      _count: { select: { postViews: true, roadmapProgress: true } },
    },
  })

  if (!student) notFound()

  const [commentCount, isMyStudentRecord] = await Promise.all([
    prisma.postComment.count({ where: { authorId: id, authorRole: 'STUDENT' } }),
    session?.user?.role === 'TEACHER'
      ? prisma.teacherStudent.findFirst({
          where: { teacherId: session.user.id, studentId: id },
          select: { linkedAt: true },
        })
      : Promise.resolve(null),
  ])

  return (
    <StudentPublicProfile
      id={student.id}
      name={student.name}
      avatarUrl={student.avatarUrl}
      createdAt={student.createdAt.toISOString()}
      lastSeenAt={student.lastSeenAt?.toISOString() ?? null}
      stats={{
        postsRead: student._count.postViews,
        roadmapsStarted: student._count.roadmapProgress,
        commentsLeft: commentCount,
      }}
      isMyStudent={!!isMyStudentRecord}
      linkedAt={isMyStudentRecord ? isMyStudentRecord.linkedAt.toISOString() : null}
      viewerRole={(session?.user?.role as 'STUDENT' | 'TEACHER' | 'ADMIN' | null) ?? null}
    />
  )
}
