import type { ReactNode } from 'react'
import { tutorMetadata } from '../metadata'

export function generateMetadata() {
  return tutorMetadata('board')
}

export default function BoardLayout({ children }: { children: ReactNode }) {
  return children
}
