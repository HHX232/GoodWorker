import { prisma } from "@/shared/prisma/prisma"
import bcrypt from "bcryptjs"
import NextAuth, { customFetch } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import Yandex from "next-auth/providers/yandex"
import type { Provider } from "next-auth/providers"
import { cookies } from "next/headers"
import { createRemoteJWKSet, jwtVerify } from "jose"
import { telegramBotLink } from "@/shared/lib/telegramBotLink"
import { resolveSocialUser } from "@/shared/lib/socialUser"
import { recordTeacherLogin } from "@/shared/lib/firstServiceReminder"
import { z } from "zod"

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

const telegramIssuer = "https://oauth.telegram.org"
const telegramKeys = createRemoteJWKSet(new URL("/.well-known/jwks.json", telegramIssuer))

const socialProviders: Provider[] = []

if (process.env.AUTH_YANDEX_ID && process.env.AUTH_YANDEX_SECRET) {
  socialProviders.push(Yandex({
    clientId: process.env.AUTH_YANDEX_ID,
    clientSecret: process.env.AUTH_YANDEX_SECRET,
    checks: ["pkce", "state"],
    authorization: {
      url: "https://oauth.yandex.ru/authorize",
      params: { scope: "login:info login:email login:avatar", optional_scope: "login:default_phone" },
    },
    userinfo: {
      url: "https://login.yandex.ru/info?format=json",
      async request({ tokens }: { tokens: { access_token?: string } }) {
        if (!tokens.access_token) throw new Error("Missing Yandex access token")
        const response = await fetch("https://login.yandex.ru/info?format=json", {
          headers: { Authorization: "OAuth " + tokens.access_token },
          cache: "no-store",
        })
        if (!response.ok) throw new Error("Yandex profile unavailable")
        return response.json()
      },
    },
  }))
}

if (process.env.AUTH_TELEGRAM_ID && process.env.AUTH_TELEGRAM_SECRET) {
  socialProviders.push({
    id: "telegram",
    name: "Telegram",
    type: "oidc",
    issuer: telegramIssuer,
    clientId: process.env.AUTH_TELEGRAM_ID,
    clientSecret: process.env.AUTH_TELEGRAM_SECRET,
    // Telegram returns its profile in the ID token and has no userinfo endpoint.
    authorization: {
      url: telegramIssuer + "/auth",
      params: { scope: "openid profile phone telegram:bot_access" },
    },
    token: telegramIssuer + "/token",
    // Telegram expects client_id in the form as well as HTTP Basic credentials.
    [customFetch](url, init) {
      if (init?.body instanceof URLSearchParams) {
        init.body.set("client_id", process.env.AUTH_TELEGRAM_ID!)
      }
      return fetch(url, init)
    },
    // Telegram rejects the length of the encrypted Auth.js state. S256 PKCE
    // binds the callback to the browser’s verifier cookie.
    checks: ["pkce"],
  })
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  pages: { signIn: "/login", error: "/login" },
  providers: [
    ...socialProviders,
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = schema.safeParse(credentials)
        if (!parsed.success) return null

        const email = parsed.data.email.trim()
        const { password } = parsed.data

        type WithBan = { id: string; name: string; email: string; password: string | null; isBanned?: boolean }

        const student: WithBan | null = await (prisma.student as { findFirst: (a: unknown) => Promise<WithBan | null> }).findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
          select: { id: true, name: true, email: true, password: true, isBanned: true },
        }).catch(() =>
          prisma.student.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
            select: { id: true, name: true, email: true, password: true },
          })
        )

        if (student?.password) {
          const ok = await bcrypt.compare(password, student.password)
          if (!ok) return null

          if (student.isBanned) return null

          return {
            id: student.id,
            name: student.name,
            email: student.email,
            role: "STUDENT",
          }
        }

        const teacher: WithBan | null = await (prisma.teacher as { findFirst: (a: unknown) => Promise<WithBan | null> }).findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
          select: { id: true, name: true, email: true, password: true, isBanned: true },
        }).catch(() =>
          prisma.teacher.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
            select: { id: true, name: true, email: true, password: true },
          })
        )

        if (teacher?.password) {
          const ok = await bcrypt.compare(password, teacher.password)
          if (!ok) return null

          if (teacher.isBanned) return null

          const adminRecord = await prisma.adminEmail.findUnique({
            where: { email: teacher.email },
            select: { id: true },
          })

          return {
            id: teacher.id,
            name: teacher.name,
            email: teacher.email,
            role: adminRecord ? "ADMIN" : "TEACHER",
          }
        }

        return null
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
  async signIn({ account, profile, user }) {
    if (account?.provider !== "telegram" && account?.provider !== "yandex") return true
    if (!profile) return false

    const jar = await cookies()
    const choice = jar.get("gw-social-role")?.value
    const referralCode = jar.get("gw-social-ref")?.value
    jar.delete("gw-social-role")
    jar.delete("gw-social-ref")
    const role = choice === "STUDENT" || choice === "TEACHER" ? choice : null
    let phone: string | null = null
    let telegramChatId: bigint | null = null
    let subject: string

    if (account.provider === "telegram") {
      if (!account.id_token) return false
      const { payload } = await jwtVerify(account.id_token, telegramKeys, {
        issuer: telegramIssuer,
        audience: process.env.AUTH_TELEGRAM_ID,
        algorithms: ["RS256", "ES256"],
      })
      if (!payload.sub || payload.sub !== account.providerAccountId) return false
      subject = payload.sub
      if (typeof payload.phone_number === "string" && payload.phone_number_verified !== false) {
        phone = payload.phone_number
      }
      const { chatId, reason } = telegramBotLink(payload.id, account.scope)
      telegramChatId = chatId
      if (reason) console.info("[telegram-login] bot link skipped:", reason)
    } else {
      if (typeof profile.id !== "string" || !profile.id || profile.id !== account.providerAccountId) return false
      subject = profile.id
      const number = z.object({ number: z.string() }).safeParse(profile.default_phone)
      if (number.success) phone = number.data.number
    }

    try {
      const localUser = await resolveSocialUser({
        provider: account.provider,
        subject,
        role,
        name: user.name,
        avatarUrl: user.image,
        email: account.provider === "yandex" ? user.email : null,
        phone,
        telegramChatId,
        referralCode,
      })
      Object.assign(user, localUser)
    } catch (error) {
      if (error instanceof Error && error.message === "Email already registered") return "/login?error=SocialEmailInUse"
      if (error instanceof Error && error.message === "Role selection required") return "/register?error=SocialRoleRequired"
      throw error
    }
    return true
  },
  async jwt({ token, user }) {
    if (user) {
      token.id = user.id
      token.role = user.role
      if (user.id && (user.role === "TEACHER" || user.role === "ADMIN")) {
        await recordTeacherLogin(user.id).catch(() => {
          console.warn("[first-service-reminder] Failed to record teacher sign-in")
        })
      }
    }
    return token
  },
  async session({ session, token }) {
    return {
      ...session,
      user: {
        ...session.user,
        id: token.id as string,
        role: token.role as "STUDENT" | "TEACHER" | "ADMIN",
      },
    }
  },
}
})