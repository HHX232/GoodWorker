'use client'

import { useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { animateFloatingShapes, buildFloatingShapes, type FloatingShapeState } from './floatingShapes'
import { useThreeLifecycle, type ThreeLifecycleContext } from './useThreeLifecycle'

const GRAY = 0x9aa0a6

/** Фигуры разбросаны по всей высоте футера, не только под шапкой. */
const SHAPE_CONFIG = [
  { geometry: () => new THREE.IcosahedronGeometry(1, 0), base: [-3.2, 1.6, -1] as [number, number, number], scale: 1, opacity: 0.5 },
  { geometry: () => new THREE.OctahedronGeometry(0.9, 0), base: [3, 0.4, 0.5] as [number, number, number], scale: 1.05, opacity: 0.4 },
  { geometry: () => new THREE.TorusGeometry(0.65, 0.22, 8, 24), base: [-0.4, -1.4, -2] as [number, number, number], scale: 0.9, opacity: 0.35 },
  { geometry: () => new THREE.TetrahedronGeometry(0.95, 0), base: [1.6, -2, 1] as [number, number, number], scale: 0.85, opacity: 0.4 },
  { geometry: () => new THREE.DodecahedronGeometry(0.7, 0), base: [3.6, -2.4, -1.6] as [number, number, number], scale: 0.8, opacity: 0.3 },
  { geometry: () => new THREE.IcosahedronGeometry(0.55, 0), base: [-3.4, -2.2, 0.2] as [number, number, number], scale: 1, opacity: 0.35 }
]

export default function FooterScene({ containerRef }: { containerRef: RefObject<HTMLDivElement | null> }) {
  const shapesRef = useRef<FloatingShapeState[]>([])

  useThreeLifecycle(containerRef, {
    cameraFov: 55,
    cameraZ: 7,
    alpha: true,
    init: (ctx: ThreeLifecycleContext) => {
      const group = new THREE.Group()
      shapesRef.current = buildFloatingShapes(group, SHAPE_CONFIG, GRAY)
      ctx.scene.add(group)
      return () => {
        shapesRef.current = []
      }
    },
    animate: (_ctx, elapsed) => animateFloatingShapes(shapesRef.current, elapsed)
  })

  return null
}
