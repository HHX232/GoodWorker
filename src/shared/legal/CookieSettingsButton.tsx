'use client'

export default function CookieSettingsButton() {
  return <button type="button" onClick={() => window.dispatchEvent(new Event('gw-open-cookie-settings'))}
    style={{background:'#17171d', color:'#fff', borderRadius:8, padding:'12px 18px', marginBottom:20}}>
    Изменить настройки cookie
  </button>
}
