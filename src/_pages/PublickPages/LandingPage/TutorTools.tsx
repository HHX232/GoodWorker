'use client'

import {landingSections} from './LandingPage'
import {ToolShowcase, useTaskLabels} from './TaskHome'
import s from './LandingPage.module.scss'
import study from './StudyHome.module.scss'

export function TutorTools() {
  const labels = useTaskLabels()
  return (
    <div className={s.page}>
      <div className={s.container}>
        <div className={study.study}>
          <section className={study.tools} aria-labelledby="tutor-tools-heading">
            <h2 id="tutor-tools-heading">{labels.tools}</h2>
            <ToolShowcase sections={landingSections()} labels={labels} calendarFirst />
          </section>
        </div>
      </div>
    </div>
  )
}
