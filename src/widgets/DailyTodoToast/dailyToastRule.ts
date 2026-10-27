const ROLES = new Set(['TEACHER', 'ADMIN', 'STUDENT'])

const inSection = (p: string, root: string) => p === root || p.startsWith(root + '/')

export const isTodayPath = (p: string) => inSection(p, '/today')

/** Пути, где тост лишний — там он не показывается и день не засчитывается. «/call…» — раздел звонка, не `/callx`. */
const isQuietPath = (p: string) => isTodayPath(p) || inSection(p, '/call')

/** Показать ли тост «Сегодня»: роль из сессии, текущий путь, сохранённый ключ дня и сегодняшний `localDateKey`. */
export function shouldShowDailyToast(a: {role?: string; pathname: string; stored: string | null; today: string}): boolean {
  return !!a.role && ROLES.has(a.role) && !isQuietPath(a.pathname) && a.stored !== a.today
}
