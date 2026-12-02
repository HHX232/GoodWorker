'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import styles from './AdminPage.module.scss'

export function WalletCreditForm() {
  const request = useRef({ key: '', id: '' })
  const [busy, setBusy] = useState(false)
  return (
    <form className={styles.promo_form} onSubmit={async e => {
      e.preventDefault()
      if (busy) return
      const form = e.currentTarget
      const fields = new FormData(form)
      const payload = { role: fields.get('role'), email: fields.get('email'), amountCents: Math.round(Number(fields.get('amount')) * 100) }
      const key = JSON.stringify(payload)
      if (request.current.key !== key) request.current = { key, id: crypto.randomUUID() }
      setBusy(true)
      try {
        const res = await fetch('/api/admin/wallet-credit', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, requestId: request.current.id }) })
        if (!res.ok) throw new Error((await res.json()).error)
        toast.success('Баланс пополнен')
        request.current.key = ''
        form.reset()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Не удалось пополнить баланс')
      } finally { setBusy(false) }
    }}>
      <h3>Пополнить личный счёт</h3>
      <label>Получатель <select name="role"><option value="STUDENT">Ученик</option><option value="TEACHER">Репетитор</option></select></label>
      <label>Email <input className={styles.notif_input} type="email" name="email" required /></label>
      <label>Сумма в USD <input className={styles.notif_input} type="number" step="0.01" min="0.01" max="1000" name="amount" required /></label>
      <button className={styles.create_promo_btn} disabled={busy}>Зачислить</button>
    </form>
  )
}
