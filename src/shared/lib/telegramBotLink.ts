export function telegramBotLink(id: unknown, scope: string | undefined) {
  // OAuth permits omitting scope when the granted permissions match the request.
  if (scope !== undefined && !scope.split(/\s+/).includes('telegram:bot_access')) {
    return { chatId: null, reason: 'scope-not-granted' }
  }

  // Bot API user IDs fit within 52 significant bits. OIDC sub is a different ID.
  const value = typeof id === 'string' && /^[1-9]\d{0,15}$/.test(id) ? Number(id) : id
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0 || value >= 2 ** 52) {
    return { chatId: null, reason: 'missing-or-invalid-user-id' }
  }

  return { chatId: BigInt(value), reason: null }
}
