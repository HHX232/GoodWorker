import { auth } from '../../../../auth'
import { recordTeacherProfileVisit } from '@/shared/lib/firstServiceReminder'

export async function POST() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) return Response.json({ error: 'unauthorized' }, { status: 401 })
  if (user.role !== 'TEACHER' && user.role !== 'ADMIN') {
    return Response.json({ error: 'forbidden' }, { status: 403 })
  }

  try {
    return Response.json({ show: await recordTeacherProfileVisit(user.id) })
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503 })
  }
}
