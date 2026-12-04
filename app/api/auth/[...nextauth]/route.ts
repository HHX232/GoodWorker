import { NextRequest } from "next/server"
import { handlers } from "../../../../auth"

export const GET = handlers.GET

export function POST(request: NextRequest) {
  // The token response can omit scope for a full grant. Keep the requested
  // Telegram scopes server-owned so the callback can interpret it correctly.
  if (request.nextUrl.pathname.endsWith("/signin/telegram") && request.nextUrl.searchParams.has("scope")) {
    return new Response(null, { status: 400 })
  }
  return handlers.POST(request)
}
