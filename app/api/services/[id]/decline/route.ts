import { replyToPersonalService } from '@/shared/lib/personalServiceReply'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return replyToPersonalService((await params).id, 'decline')
}
