'use client'

import { useEffect, useState } from 'react'
import styles from './LectureHome.module.scss'

const note = 'Производная показывает, как быстро меняется функция. В выбранной точке она равна наклону касательной.'

export function LectureExample() {
  const [length, setLength] = useState(note.length)
  const [x, setX] = useState(1)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    function animate() {
      cancelAnimationFrame(frame)
      if (media.matches) { setLength(note.length); return }
      const start = performance.now()
      function tick(now: number) {
        const length = Math.min(note.length, Math.floor((now - start) / 28))
        setLength(length)
        if (length < note.length) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
    animate()
    media.addEventListener('change', animate)
    return () => { cancelAnimationFrame(frame); media.removeEventListener('change', animate) }
  }, [])
  const px = 200 + 64 * x, py = 172 - 32 * x * x
  return <article className={styles.paper}>
    <small>Пример конспекта</small><h2>Производная функции</h2>
    <p className={styles.typed}><span aria-hidden>{note.slice(0, length)}{length < note.length && '▏'}</span><span className={styles.sr}>{note}</span></p>
    <p className={styles.formula}>f(x) = x² &nbsp; · &nbsp; f′(x) = 2x</p>
    <svg viewBox="0 0 400 205" role="img" aria-label="График параболы с касательной" onPointerMove={e => {
      const matrix = e.currentTarget.getScreenCTM()
      if (matrix) setX(Math.max(-2, Math.min(2, Math.round((new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()).x - 200) / 64 * 20) / 20)))
    }}>
      <defs><pattern id="lectureGrid" width="32" height="32" x="8" y="12" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#dedbe8"/></pattern></defs>
      <rect width="400" height="205" fill="url(#lectureGrid)"/><path d="M0 172H400 M200 0V205" stroke="#a9a4b4"/>
      <text x="385" y="188">x</text><text x="207" y="15">y</text>
      <text x="187" y="188">0</text><text x="260" y="188">1</text><text x="185" y="143">1</text>
      <path className={styles.curve} d="M40 -28 Q200 372 360 -28" pathLength="1" stroke="#7443ec" fill="none" strokeWidth="3"/>
      <line x1="0" x2="400" y1={py+x*px} y2={py-x*(400-px)} stroke="#ae94ef" strokeWidth="2"/>
      <circle cx={px} cy={py} r="5" fill="#7044ea"/>
    </svg>
    <label>Точка x <input type="range" min="-2" max="2" step=".05" value={x} onChange={e=>setX(Number(e.target.value))}/><output>{x.toLocaleString('ru')} · наклон {(2*x).toLocaleString('ru')}</output></label>
  </article>
}
