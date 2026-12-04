export function profileEmail(email?: string | null): string | undefined {
  return email && !email.toLowerCase().endsWith('@social.invalid') ? email : undefined
}
