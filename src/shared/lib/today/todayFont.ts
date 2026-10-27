import { Manrope } from 'next/font/google'

/** Шрифт «Сегодня» — один вызов на страницу /today и тост; CSS берёт его через `--font-today` (см. _todayTokens.scss). */
export const todayFont = Manrope({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-today' })
