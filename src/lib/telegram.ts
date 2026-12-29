const BOT_API = (token: string) => `https://api.telegram.org/bot${token}`

export async function sendTelegramMessage(chatId: bigint, text: string, format: "Markdown" | "plain" = "Markdown"): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return false
  try {
    const res = await fetch(`${BOT_API(token)}/sendMessage`, {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId.toString(), text, parse_mode: format === 'plain' ? undefined : format }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function notifyBookingAdmin(event: 'booking' | 'chat', text: string) {
  const recipient = process.env.TELEGRAM_BOOKING_CHAT_ID ?? '1128232846'
  if (!/^[1-9]\d*$/.test(recipient)) {
    console.error('[telegram]', event, 'invalid admin recipient')
    return
  }
  const ok = await sendTelegramMessage(BigInt(recipient), text, 'plain')
  if (!ok) console.error('[telegram]', event, 'admin delivery failed')
  else console.info('[telegram]', event, 'admin delivery accepted')
}
