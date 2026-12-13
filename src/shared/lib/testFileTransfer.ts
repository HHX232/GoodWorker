// Keep the file in this tab only, across the client-side route transition.
let pending: File | undefined

export function stageTestFile(file: File) {
  pending = file
}

export function takeTestFile() {
  const file = pending
  pending = undefined
  return file
}
