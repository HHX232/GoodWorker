'use client'

export default function CookieSettingsButton({ testMode }: { testMode: boolean }) {
  if (testMode) {
    return <p>В тестовом режиме аналитика Google и Яндекса, включая Вебвизор, включена для всех. Сохранённые настройки cookie снова будут действовать после теста.</p>
  }

  return <button type="button" onClick={() => window.dispatchEvent(new Event('gw-open-cookie-settings'))}
    style={{background:'#17171d', color:'#fff', borderRadius:8, padding:'12px 18px', marginBottom:20}}>
    Изменить настройки cookie
  </button>
}
