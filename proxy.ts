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