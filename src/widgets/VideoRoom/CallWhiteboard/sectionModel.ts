export type Point = [number, number, number]
export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const shift = (a: Point, b: Point, t: number) => a.map((x, i) => x + t * b[i]) as Point
const cross = ([x, y, z]: Point, [a, b, c]: Point): Point => [y * c - z * b, z * a - x * c, x * b - y * a]
const unit = (p: Point) => p.map((x) => x / Math.hypot(...p)) as Point
export const rad = Math.PI / 180
export const bodies = {
  prism: 'Призма',
  pyramid: 'Пирамида',
  cube: 'Куб',
  box: 'Прямоугольный параллелепипед',
  tetra: 'Тетраэдр',
  octa: 'Октаэдр',
  truncated: 'Усечённая пирамида',
  cylinder: 'Цилиндр',
  cone: 'Конус',
  frustum: 'Усечённый конус',
  sphere: 'Шар'
}
export type Body = keyof typeof bodies
export const sectionDefaults = {
  body: 'prism' as Body,
  yaw: -53,
  pitch: 25,
  depth: 3,
  topRatio: 0.5,
  strokes: [] as Point[][],
  anchors: [] as Point[]
}
type Settings = typeof sectionDefaults & {n: number; r: number; h: number; tilt: number; turn: number; offset: number}
const seq = (n: number) => Array.from({length: n}, (_, i) => i)
export function geometry(p: Settings) {
  const {body, r} = p
  const sphere = body === 'sphere',
    round = ['cylinder', 'cone', 'frustum'].includes(body)
  const n = round ? 120 : body === 'tetra' ? 3 : ['cube', 'box', 'octa'].includes(body) ? 4 : p.n
  const h = body === 'cube' ? r : body === 'tetra' ? r * Math.SQRT2 : body === 'octa' ? r * 2 : p.h
  const w = body === 'cube' ? r : p.depth
  const ring = (z: number, factor: number) =>
    seq(n).map((i): Point => {
      const t = (2 * Math.PI * i) / n
      if (body === 'cube' || body === 'box') return [i === 0 || i === 3 ? -r / 2 : r / 2, i < 2 ? -w / 2 : w / 2, z]
      return [factor * r * Math.cos(t), factor * r * Math.sin(t), z]
    })
  const pyramid = ['cone', 'pyramid', 'tetra', 'octa'].includes(body)
  const vertices: Point[] = sphere ? [] : ring(body === 'octa' ? 0 : -h / 2, 1)
  if (!sphere) {
    if (pyramid) vertices.push([0, 0, h / 2])
    else vertices.push(...ring(h / 2, ['truncated', 'frustum'].includes(body) ? p.topRatio : 1))
    if (body === 'octa') vertices.push([0, 0, -h / 2])
  }
  const size = sphere ? r : Math.max(...vertices.map((pt) => Math.hypot(...pt)))
  const yaw = p.yaw * rad,
    pitch = p.pitch * rad
  const view: Point = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch)]
  const right: Point = [-Math.sin(yaw), Math.cos(yaw), 0],
    up = cross(view, right)
  const k = 135 / size
  const project = (q: Point) => [320 + k * dot(q, right), 196 - k * dot(q, up)]
  const edges = new Map<string, {i: number; j: number; visible: boolean; hidden: boolean}>()
  const faces: {points: Point[]; normal: Point}[] = []
  function face(ids: number[]) {
    const points = ids.map((i) => vertices[i])
    const normal = unit(cross(shift(points[1], points[0], -1), shift(points[2], points[0], -1)))
    faces.push({points, normal})
    const visible = dot(normal, view) > 1e-8
    ids.forEach((i, m) => {
      const j = ids[(m + 1) % ids.length],
        key = [Math.min(i, j), Math.max(i, j)].join('/')
      const old = edges.get(key)
      edges.set(key, {i, j, visible: visible || !!old?.visible, hidden: !visible || !!old?.hidden})
    })
  }
  if (!sphere) {
    if (body !== 'octa') face(seq(n).reverse())
    if (!pyramid) face(seq(n).map((i) => i + n))
    for (const i of seq(n)) {
      const j = (i + 1) % n
      face(pyramid ? [i, j, n] : [i, j, j + n, i + n])
      if (body === 'octa') face([j, i, n + 1])
    }
  }
  function limits(normal: Point) {
    if (sphere) return [-r, r]
    const distances = vertices.map((q) => dot(q, normal))
    return [Math.min(...distances), Math.max(...distances)]
  }
  function through([x, y, z]: Point[]) {
    const direction = cross(shift(y, x, -1), shift(z, x, -1))
    if (Math.hypot(...direction) < 1e-6 * size * size) return null
    const normal = unit(direction),
      [min, max] = limits(normal)
    return {
      turn: (Math.atan2(normal[1], normal[0]) / rad + 360) % 360,
      tilt: Math.acos(normal[2]) / rad,
      offset: Math.min(100, Math.max(-100, (100 * (2 * dot(x, normal) - min - max)) / (max - min)))
    }
  }
  // Intersect the orthographic viewing ray with the front of a convex solid.
  function hit(x: number, y: number): Point | null {
    const origin = shift(shift([0, 0, 0], right, (x - 320) / k), up, (196 - y) / k)
    if (sphere) {
      const delta = r * r - dot(origin, origin)
      return delta < 0 ? null : shift(origin, view, Math.sqrt(delta))
    }
    let near = Infinity,
      far = -Infinity
    for (const {points, normal} of faces) {
      const slope = dot(view, normal),
        gap = dot(shift(points[0], origin, -1), normal)
      if (Math.abs(slope) < 1e-9) {
        if (gap < -1e-8) return null
      } else if (slope > 0) near = Math.min(near, gap / slope)
      else far = Math.max(far, gap / slope)
    }
    return far > near + 1e-8 ? null : shift(origin, view, near)
  }
  const a = p.tilt * rad,
    b = p.turn * rad
  const normal: Point = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]
  const u: Point = [-Math.sin(b), Math.cos(b), 0],
    v = cross(normal, u)
  const [min, max] = limits(normal)
  const d = (max + min + ((max - min) * p.offset) / 100) / 2
  const origin = shift([0, 0, 0], normal, d)
  const cut: Point[] = []
  function add(q: Point) {
    if (!cut.some((pt) => Math.hypot(...shift(pt, q, -1)) < 1e-7)) cut.push(q)
  }
  const radius = Math.sqrt(Math.max(0, r * r - d * d))
  if (sphere) {
    for (const i of seq(radius < 1e-7 ? 1 : 120)) {
      const t = i * 3 * rad
      cut.push(shift(shift(origin, u, radius * Math.cos(t)), v, radius * Math.sin(t)))
    }
  } else
    for (const {i, j} of edges.values()) {
      const x = dot(vertices[i], normal) - d,
        y = dot(vertices[j], normal) - d
      if (Math.abs(x) < 1e-9) add(vertices[i])
      if (Math.abs(y) < 1e-9) add(vertices[j])
      if (x * y < 0) add(shift(vertices[i], shift(vertices[j], vertices[i], -1), x / (x - y)))
    }
  const center = cut.reduce((c, q) => shift(c, q, 1 / cut.length), [0, 0, 0] as Point)
  function angle(pt: Point) {
    const q = shift(pt, center, -1)
    return Math.atan2(dot(q, v), dot(q, u))
  }
  cut.sort((x, y) => angle(x) - angle(y))
  const area = sphere
    ? Math.PI * radius ** 2
    : Math.abs(cut.reduce((sum, q, i) => sum + dot(cross(q, cut[(i + 1) % cut.length]), normal), 0)) / 2
  const perimeter = sphere
    ? 2 * Math.PI * radius
    : cut.reduce((sum, q, i) => sum + Math.hypot(...shift(q, cut[(i + 1) % cut.length], -1)), 0)
  const plane = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([x, y]) => shift(shift(origin, u, size * x), v, size * y))
  const type =
    cut.length < 2
      ? 'Точка'
      : cut.length === 2
        ? 'Отрезок'
        : sphere || (round && Math.abs(Math.sin(a)) < 1e-7)
          ? 'Круг'
          : round && cut.length > 4
            ? 'Криволинейное сечение'
            : cut.length + '-угольник'
  return {
    vertices,
    faces,
    edges: [...edges.values()],
    area,
    perimeter,
    d,
    plane,
    cut,
    project,
    hit,
    through,
    round,
    sphere,
    view,
    type,
    normal
  }
}
