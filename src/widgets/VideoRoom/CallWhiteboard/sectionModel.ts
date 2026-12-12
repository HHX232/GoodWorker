type Point = [number, number, number]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const shift = (a: Point, b: Point, t: number) => a.map((x, i) => x + t * b[i]) as Point
export const rad = Math.PI / 180
export function sectionModel(
  n: number,
  r: number,
  h: number,
  pyramid: boolean,
  tilt: number,
  turn: number,
  offset: number
) {
  const a = tilt * rad,
    b = turn * rad
  const normal: Point = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]
  const u: Point = [-Math.sin(b), Math.cos(b), 0],
    v: Point = [-normal[2] * Math.cos(b), -normal[2] * Math.sin(b), Math.sin(a)]
  const base = Array.from(
    {length: n},
    (_, i): Point => [r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n), -h / 2]
  )
  const vertices = base.concat(pyramid ? [[0, 0, h / 2]] : base.map(([x, y]): Point => [x, y, h / 2]))
  const distances = vertices.map((p) => dot(p, normal))
  const min = Math.min(...distances),
    max = Math.max(...distances)
  const d = (max + min + ((max - min) * offset) / 100) / 2
  const cut: Point[] = []
  function add(p: Point) {
    if (!cut.some((q) => Math.hypot(...shift(p, q, -1)) < 1e-7)) cut.push(p)
  }
  const edges = new Map<string, {i: number; j: number; visible: boolean}>()
  const view: Point = [0.6, -0.8, 0.46]
  const faces: Point[][] = []
  function face(ids: number[], out: Point) {
    if (dot(out, view) > 0) faces.push(ids.map((i) => vertices[i]))
    ids.forEach((i, k) => {
      const j = ids[(k + 1) % ids.length],
        key = [Math.min(i, j), Math.max(i, j)].join('/')
      edges.set(key, {i, j, visible: !!edges.get(key)?.visible || dot(out, view) > 0})
    })
  }
  const ids = base.map((_, i) => i)
  face(ids, [0, 0, -1])
  if (!pyramid)
    face(
      ids.map((i) => i + n),
      [0, 0, 1]
    )
  ids.forEach((i) => {
    const j = (i + 1) % n,
      t = ((2 * i + 1) * Math.PI) / n
    face(pyramid ? [i, j, n] : [i, j, j + n, i + n], [
      Math.cos(t),
      Math.sin(t),
      pyramid ? (r * Math.cos(Math.PI / n)) / h : 0
    ])
  })
  for (const {i, j} of edges.values()) {
    const x = distances[i] - d,
      y = distances[j] - d
    if (Math.abs(x) < 1e-9) add(vertices[i])
    if (Math.abs(y) < 1e-9) add(vertices[j])
    if (x * y < 0) add(shift(vertices[i], shift(vertices[j], vertices[i], -1), x / (x - y)))
  }
  const center = cut.reduce((c, p) => shift(c, p, 1 / cut.length), [0, 0, 0] as Point)
  function angle(p: Point) {
    const q = shift(p, center, -1)
    return Math.atan2(dot(q, v), dot(q, u))
  }
  cut.sort((p, q) => angle(p) - angle(q))
  const area =
    Math.abs(
      cut.reduce((sum, p, i) => {
        const q = cut[(i + 1) % cut.length]
        return sum + dot(p, u) * dot(q, v) - dot(p, v) * dot(q, u)
      }, 0)
    ) / 2
  const size = Math.hypot(r, h / 2) * 1.06
  const origin = normal.map((x) => x * d) as Point
  const plane = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([x, y]) => shift(shift(origin, u, x * size), v, y * size))
  return {vertices, faces, edges: Array.from(edges.values()), cut, area, plane, d, size}
}
