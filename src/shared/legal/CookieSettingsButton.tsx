'use client'

export default function CookieSettingsButton({ testMode }: { testMode: boolean }) {
  return <>
    <p>Microsoft Clarity с вашего согласия записывает клики, прокрутку и движения мыши для анализа удобства сайта. Текст страницы маскируется. Изменить выбор можно здесь.</p>
    {testMode && <p>В тестовом режиме аналитика Google и Яндекса, включая Вебвизор, включена для всех. Кнопка меняет настройки только для Microsoft Clarity.</p>}
    <button type="button" onClick={() => window.dispatchEvent(new Event('gw-open-cookie-settings'))}
      style={{background:'#17171d', color:'#fff', borderRadius:8, padding:'12px 18px', marginBottom:20}}>
      Изменить настройки cookie
    </button>
  </>
}
