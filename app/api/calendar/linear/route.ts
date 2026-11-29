import {NextRequest, NextResponse} from 'next/server'
import {auth} from '../../../../auth'

interface Issue {
  id: string
  identifier: string
  title: string
  dueDate: string
  url: string
  state: {name: string; type: string}
}

interface IssuePage {
  nodes: Issue[]
  pageInfo: {hasNextPage: boolean; endCursor: string | null}
}

const query = `
  query CalendarIssues($filter: IssueFilter!, $after: String) {
    issues(first: 100, after: $after, filter: $filter) {
      nodes { id identifier title dueDate url state { name type } }
      pageInfo { hasNextPage endCursor }
    }
  }
`

function dateValue(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value ? timestamp : NaN
}

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({error: 'Unauthorized'}, {status: 401})

  const {id, role} = session.user as {id: string; role: string}
  const {LINEAR_CALENDAR_API_KEY: apiKey, LINEAR_CALENDAR_USER_ID: ownerId, LINEAR_CALENDAR_TEAM_ID: teamId} = process.env
  const params = request.nextUrl.searchParams

  // ponytail: One private feed for the configured GW account. Use per-user OAuth for shared rollout.
  if (!apiKey || !ownerId || !teamId || id !== ownerId || params.get('teacherId') !== id ||
      (role !== 'ADMIN' && role !== 'TEACHER')) {
    return NextResponse.json({issues: []})
  }

  const start = params.get('start')
  const end = params.get('end')
  const days = (dateValue(end) - dateValue(start)) / 86_400_000
  if (!Number.isFinite(days) || days < 0 || days > 41) {
    return NextResponse.json({error: 'Invalid calendar interval'}, {status: 400})
  }

  const filter = {team: {id: {eq: teamId}}, dueDate: {gte: start, lte: end}}
  const issues: Issue[] = []
  const signal = AbortSignal.timeout(10_000)
  let after: string | null = null

  try {
    do {
      const response = await fetch('https://api.linear.app/graphql', {
        method: 'POST',
        headers: {Authorization: apiKey, 'Content-Type': 'application/json'},
        body: JSON.stringify({query, variables: {filter, after}}),
        cache: 'no-store',
        signal,
      })
      const result: {data?: {issues: IssuePage}; errors?: unknown[]} = await response.json()
      const page = result.data?.issues
      if (!response.ok || result.errors?.length || !page) throw new Error('Linear query failed')
      issues.push(...page.nodes.filter(issue => issue.url.startsWith('https://linear.app/')))
      if (page.pageInfo.hasNextPage && (!page.pageInfo.endCursor || page.pageInfo.endCursor === after)) {
        throw new Error('Invalid Linear cursor')
      }
      after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
    } while (after)

    return NextResponse.json({issues}, {headers: {'Cache-Control': 'private, no-store'}})
  } catch {
    return NextResponse.json({error: 'Linear unavailable'}, {status: 502})
  }
}
