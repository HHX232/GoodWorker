import { tutorRouting } from '@/shared/lib/tutorExperiment'
import { parseAudience } from '@/_pages/PublickPages/LandingPage/audience'
import { HOME_AUDIENCE_COOKIE, HOME_PREVIEW_COOKIE, HOME_COOKIE, assignHome, homeGroup, homeEnabled, homePreview } from '@/shared/lib/homeExperiment'
import { authLink, returnPath } from '@/shared/lib/authReturn'
import { ONLY_TEACHERS_PAGES, PUBLICK_PAGES } from "@/shared/constants/pages/pages.constants"
import { NextResponse } from "next/server"
import { auth } from "./auth"

const teacherOnlyPaths = [
  "/statistics",
  "/calendar",
  "/teacher-profile",
  ...ONLY_TEACHERS_PAGES,
]

const studentOnlyPaths = [
  "/student-profile",
]

const authPaths = [
  "/profile", "/call", "/today", "/chats", "/files", "/student-calendar", "/report", "/edit-test", "/homework",
]

export default auth((req) => {
  const { auth: session } = req
  const path = req.nextUrl.pathname

  const isLoggedIn = !!session
  const role = session?.user?.role

  const tutorResponse = tutorRouting(req)
  if (tutorResponse) return tutorResponse

  const variants = req.nextUrl.searchParams.getAll('variant')
  if (path === '/' && req.method === 'GET' && !req.headers.has('next-router-prefetch') &&
      req.headers.get('purpose') !== 'prefetch' &&
      !/bot|crawler|spider|preview|lighthouse/i.test(req.headers.get('user-agent') ?? '')) {
    const preview = variants.length === 1 ? homePreview(variants[0]) : undefined
    const audience = parseAudience(Object.fromEntries(req.nextUrl.searchParams))
    const assign = !isLoggedIn && !preview && !homePreview(req.cookies.get(HOME_PREVIEW_COOKIE)?.value) &&
      homeEnabled() && !homeGroup(req.cookies.get(HOME_COOKIE)?.value)
    const assignment = assign ? assignHome() : undefined
    if (assignment) req.cookies.set(HOME_COOKIE, assignment)
    const response = NextResponse.next({ request: { headers: req.headers } })
    const options = { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' } as const
    if (assignment) response.cookies.set(HOME_COOKIE, assignment, { ...options, maxAge: 30 * 86400 })
    if (preview) response.cookies.set(HOME_PREVIEW_COOKIE, preview, options)
    if (audience) response.cookies.set(HOME_AUDIENCE_COOKIE, audience, options)
    else if (preview) response.cookies.delete(HOME_AUDIENCE_COOKIE)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }

  const usersMatch = path.match(/^\/users\/([^/]+)/)
  if (usersMatch && isLoggedIn) {
    const urlUserId = usersMatch[1]
    const sessionUserId = session?.user?.id

    if (urlUserId === sessionUserId) {
      const profilePath = role === "STUDENT" ? "/student-profile" : "/teacher-profile"
      return NextResponse.redirect(new URL(profilePath, req.url))
    }
  }

  const isTeacherOnly = teacherOnlyPaths.some((p) => path.startsWith(p))
  const isStudentOnly = studentOnlyPaths.some((p) => path.startsWith(p))
  const isAuthRequired = authPaths.some((p) => path === p || path.startsWith(p + "/"))
  const isPublicRoute = PUBLICK_PAGES.includes(path)
  const isAdminOnly = path.startsWith('/admin')

  if (!isLoggedIn && (isAdminOnly || isTeacherOnly || isStudentOnly || isAuthRequired)) {
    return NextResponse.redirect(new URL(authLink('/login', path + req.nextUrl.search), req.url))
  }

  if (isAdminOnly && role !== 'ADMIN') {
    return NextResponse.redirect(new URL('/', req.url))
  }

  if (isTeacherOnly && role !== "TEACHER" && role !== "ADMIN") {
    return NextResponse.redirect(new URL("/student-profile", req.url))
  }

  if (isStudentOnly && role !== "STUDENT" && role !== "ADMIN") {
    return NextResponse.redirect(new URL("/teacher-profile", req.url))
  }

  if (isPublicRoute && isLoggedIn) {
    return NextResponse.redirect(new URL(returnPath(req.nextUrl.searchParams.get("callbackUrl")), req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
}