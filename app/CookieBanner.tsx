import Link from 'next/link'
import './cookie-banner.css'

export type CookieTheme = 'home' | 'lecture' | 'paper'
export function CookieBanner({testMode, theme, choice, choose, showPolicyLink = true}: {testMode: boolean; showPolicyLink?: boolean; theme: CookieTheme; choice: string | null; choose: (value: string) => void}) {
  return <aside className={'gw-cookie gw-cookie--'+theme} aria-label="Настройки cookie">
    <div className="gw-cookie-art" aria-hidden="true">
      {theme === 'home' ? <div className="gw-cookie-orbit"><i/><i/><i/><b/></div> :
       theme === 'lecture' ? <div className="gw-cookie-wave">{[12,25,42,21,56,34,15,36,49,22,10].map((h,i)=><i key={i} style={{height:h}}/>)}</div> :
       <span className="gw-cookie-layers"><i/><i/><i/></span>}
    </div>
    <div className="gw-cookie-copy">
      <h2>{theme === 'paper' ? 'Ваша приватность' : 'Настройки cookie'}</h2>
      <p>{testMode
        ? 'Разрешить Microsoft Clarity записывать клики, прокрутку и движения мыши? Выбор касается только Clarity. Аналитика Google и Яндекса уже включена в тестовом режиме.'
        : 'Обязательные cookie нужны для входа. С вашего согласия включим аналитику Google, Яндекса и Microsoft Clarity, включая запись кликов, прокрутки и движений мыши.'}</p>
      {showPolicyLink && <Link href="/cookies">Политика cookie</Link>}
    </div>
    <div className="gw-cookie-actions">
      <button type="button" aria-pressed={choice==='no'} onClick={()=>choose('no')}>{testMode ? 'Отказаться' : 'Отклонить куки'}</button>
      <button type="button" aria-pressed={choice==='yes'} onClick={()=>choose('yes')}>{testMode ? 'Разрешить Clarity' : 'Принять куки'}</button>
    </div>
  </aside>
}
