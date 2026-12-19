'use client'

import { SeoText } from './Seo'
import { Examples, Features, FilesBundle, FinalCta, HowItWorks } from './Sections'
import s from './LectureLanding.module.scss'

export function LectureLanding() {
  return (
    <div className={s.page}>
      <FilesBundle />
      <Examples />
      <HowItWorks />
      <Features />
      <FinalCta />
      <SeoText />
    </div>
  )
}
