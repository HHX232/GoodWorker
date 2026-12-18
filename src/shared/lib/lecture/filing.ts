/** Compare course names, keeping unrelated subjects (including standalone geometry) separate. */
export function subjectKey(name: string) {
  const cleaned = name.toLocaleLowerCase('ru').replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()
    .replace(/^(?:матан|матанализ|мат анализ|математический анализ)(?= |$)/u, 'матанализ')
  return cleaned.replace(/^матанализ (?:и )?(?:аналитическая )?геометрия$/, 'матанализ')
}

export function matchSubjectFolder<T extends { name: string }>(subject: string, folders: T[]) {
  const key = subjectKey(subject)
  if (!key) return
  // Prefer the full course name over an abbreviated auto-folder, even when both exist.
  return folders.filter(f => subjectKey(f.name) === key)
    .sort((a, b) => b.name.length - a.name.length)[0]
}

export function needsNoteTitle(title: string) {
  return !title.trim() || /^(?:Лекция|Lecture|讲座|लेक्चर) .{0,42}\d{1,2}:\d{2}/i.test(title)
}
