/** Stable by viewer across the teacher, student and public profiles.
 * The query override changes presentation only. Authorization stays with each route.
 */
export function profileVariant(viewerId?: string | null, preview?: string): 'A' | 'B' {
  if (preview === 'A' || preview === 'B') return preview
  if (!viewerId) return 'A'
  let hash = 2166136261
  for (const c of 'profile-v1:' + viewerId) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return (hash >>> 0) % 100 < 65 ? 'B' : 'A'
}
