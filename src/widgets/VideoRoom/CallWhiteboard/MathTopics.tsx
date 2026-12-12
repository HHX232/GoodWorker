import React from 'react'
type Control = [string, number, number, number, number?]
function topic(name: string, summary: string, group: string, ...fields: Control[]) {
  return {name, summary, group, fields}
}
const geo = 'Геометрия',
  num = 'Арифметика',
  alg = 'Алгебра'
const pair: Control[] = [
  ['a', 1, 10, 3],
  ['b', 1, 10, 4]
]
const radius: Control = ['Радиус', 1, 10, 5]
const axis = (name: string, value: number): Control => [name, -5, 5, value]
export const topics = {
  triangle: topic(
    'Треугольники и их центры',
    'Медианы, центр тяжести и центр вписанной окружности.',
    geo,
    ['Основание', 3, 10, 8],
    ['Высота', 2, 7, 5],
    ['Проекция вершины', 0, 10, 3]
  ),
  coords: topic(
    'Координатная плоскость',
    'Координаты концов, длина и середина отрезка.',
    alg,
    axis('x₁', -3),
    axis('y₁', -2),
    axis('x₂', 4),
    axis('y₂', 3)
  ),
  graph: topic(
    'Графики функций',
    'Прямая и парабола по коэффициентам.',
    alg,
    ['a', -3, 3, 1, 0.1],
    axis('b', 0),
    axis('c', -1)
  ),
  angleTool: topic('Углы и транспортир', 'Градусная мера угла и биссектриса.', geo, ['Угол, °', 0, 180, 60]),
  line: topic(
    'Числовая прямая',
    'Расстояние между двумя числами и их сумма.',
    num,
    axis('Первое число', -2),
    axis('Второе число', 4)
  ),
  fraction: topic(
    'Доли и дроби',
    'Доли круга и перевод в десятичную дробь.',
    num,
    ['Числитель', 0, 12, 3],
    ['Знаменатель', 1, 12, 4]
  ),
  count: topic(
    'Счёт и группировка',
    'Группы точек и деление с остатком.',
    num,
    ['Количество', 1, 60, 27],
    ['Размер группы', 1, 12, 10]
  ),
  digits: topic(
    'Разряды числа',
    'Цифры и их вес при переносе запятой.',
    num,
    ['Число', 1, 99999, 12345],
    ['Знаков после запятой', 0, 4, 1]
  ),
  percent: topic(
    'Отношения и проценты',
    'Часть, целое и процент от числа.',
    num,
    ['Процент', 0, 100, 35],
    ['Целое', 1, 1000, 100]
  ),
  clock: topic(
    'Циферблат и время',
    'Положение стрелок и угол между ними.',
    num,
    ['Часы', 0, 23, 10],
    ['Минуты', 0, 59, 10]
  ),
  prime: topic(
    'Делимость и простые числа',
    'Делители, простые множители, НОД и НОК.',
    num,
    ['Первое число', 2, 100, 24],
    ['Второе число', 2, 100, 18]
  ),
  bars: topic('Схемы задач отрезками', 'Сумма частей и разность длин.', num, ...pair),
  area: topic('Формулы через площади', 'Квадрат суммы через площади четырёх частей.', alg, ...pair),
  parallel: topic(
    'Параллельность и перпендикулярность',
    'Секущая и соответственные углы.',
    geo,
    ['Наклон секущей, °', 25, 155, 60],
    ['Расстояние', 1, 6, 3]
  ),
  pyth: topic('Теорема Пифагора', 'Площади квадратов на катетах и гипотенузе.', geo, ...pair),
  quad: topic(
    'Четырёхугольники',
    'Основания, высота, диагонали и средняя линия.',
    geo,
    ['Нижнее основание', 1, 10, 8],
    ['Верхнее основание', 1, 10, 6],
    ['Высота', 1, 7, 4],
    ['Сдвиг', -4, 4, 2]
  ),
  polygon: topic('Правильные многоугольники', 'Стороны, радиус и апофема.', geo, ['Число сторон', 3, 20, 7], radius),
  circle: topic(
    'Элементы окружности и круга',
    'Хорда, длина дуги и площадь сектора.',
    geo,
    ['Угол, °', 0, 360, 90],
    radius
  ),
  inscribed: topic('Углы, связанные с окружностью', 'Центральный и вписанный углы на одной дуге.', geo, [
    'Центральный угол, °',
    5,
    300,
    105
  ]),
  tangent: topic('Касательные, секущие и степень точки', 'Две касательные и секущая через центр.', geo, radius, [
    'Расстояние от точки до круга',
    1,
    10,
    4
  ])
}
export type Topic = keyof typeof topics
const violet = '#5848bf',
  orange = '#d96a27',
  mint = '#08887e',
  pale = '#e8e4ff',
  ink = '#30314b'
const rad = Math.PI / 180
const round = (x: number) => +x.toFixed(3)
const seq = (n: number) => Array.from({length: n}, (_, i) => i)
function segment(x: number, y: number, u: number, v: number, color = violet, dash = false) {
  return <line x1={x} y1={y} x2={u} y2={v} stroke={color} strokeWidth={3} strokeDasharray={dash ? '7 6' : undefined} />
}
function label(x: number, y: number, value: React.ReactNode, color = ink) {
  return (
    <text textAnchor='middle' x={x} y={y} fontSize={20} fill={color}>
      {value}
    </text>
  )
}
function box(x: number, y: number, w: number, h: number, fill = pale) {
  return <rect x={x} y={y} width={w} height={h} fill={fill} stroke={violet} strokeWidth={2} />
}
function disk(x: number, y: number, r: number, fill = 'none') {
  return <circle cx={x} cy={y} r={r} fill={fill} stroke={ink} strokeWidth={2} />
}
function shape(...points: number[][]) {
  return <polygon points={points.map((p) => p.join(',')).join(' ')} stroke={violet} strokeWidth={3} fill={pale} />
}
function result(text: string, diagram: React.ReactNode) {
  return (
    <>
      {diagram}
      {label(320, 404, text)}
    </>
  )
}
export function Diagram({kind, values}: {kind: Topic; values: number[]}) {
  const [a, b, c, d] = topics[kind].fields.map(([, min, max, value], i) =>
    Math.min(max, Math.max(min, values[i] ?? value))
  )
  const polar = (t: number, r = 150) => [320 + r * Math.cos(t * rad), 190 - r * Math.sin(t * rad)] as const
  const ray = (t: number, r: number, color = violet) => segment(320, 190, ...polar(t, r), color)
  switch (kind) {
    case 'triangle': {
      const k = Math.min(470 / Math.max(a, c), 285 / b),
        x = 320 - (k * Math.max(a, c)) / 2,
        w = a * k,
        h = b * k,
        t = c * k
      const l = Math.hypot(w - t, h),
        r = Math.hypot(t, h),
        radius = (w * h) / (l + r + w)
      return result(
        'M — центр тяжести     I — центр вписанной окружности',
        <g transform={`translate(${x} 340)`}>
          {shape([0, 0], [w, 0], [t, -h])}
          {disk((w * r + w * t) / (l + r + w), -radius, radius)}
          {segment(0, 0, (w + t) / 2, -h / 2, mint)}
          {segment(w, 0, t / 2, -h / 2, mint)}
          {segment(t, -h, w / 2, 0, mint)}
          {disk((w + t) / 3, -h / 3, 4, mint)}
          {label((w + t) / 3 + 13, -h / 3, 'M')}
          {label((w * r + w * t) / (l + r + w), -radius, 'I', orange)}
        </g>
      )
    }
    case 'coords':
    case 'graph': {
      const X = (x: number) => 320 + x * 32,
        Y = (y: number) => 190 - y * 32
      const graph = kind === 'graph'
      return result(
        graph
          ? `y = ${a}x² ${b < 0 ? '−' : '+'} ${Math.abs(b)}x ${c < 0 ? '−' : '+'} ${Math.abs(c)}`
          : `M (${(a + c) / 2}; ${(b + d) / 2})     AB = ${round(Math.hypot(a - c, b - d))}`,
        <>
          {seq(11).map((i) => (
            <g key={i} stroke='#deddee'>
              <path d={`M160 ${30 + i * 32}h320 M${160 + i * 32} 30v320`} />
            </g>
          ))}
          {segment(150, 190, 490, 190, ink)}
          {segment(320, 20, 320, 359, ink)}
          {label(506, 197, 'x')}
          {label(340, 25, 'y')}
          {label(352, 213, 1)}
          {label(306, 164, 1)}
          {graph ? (
            <svg x={160} y={30} width={320} height={320} overflow='hidden'>
              <polyline
                fill='none'
                stroke={violet}
                strokeWidth={4}
                points={seq(501)
                  .map((i) => {
                    const x = i / 50 - 5
                    return [i * 0.64, 160 - 32 * (a * x * x + b * x + c)].join(',')
                  })
                  .join(' ')}
              />
            </svg>
          ) : (
            <>
              {segment(X(a), Y(b), X(c), Y(d))}
              {label(X(a) - 14, Y(b), 'A')}
              {label(X(c) + 14, Y(d), 'B')}
              {disk(X((a + c) / 2), Y((b + d) / 2), 5, orange)}
            </>
          )}
        </>
      )
    }
    case 'angleTool':
      return result(
        `α = ${a}°     α / 2 = ${a / 2}°`,
        <g transform='translate(0 110)'>
          {seq(37).map((i) => (
            <g key={i}>
              {segment(...polar(5 * i, 220), ...polar(5 * i, i % 2 ? 213 : 206), ink)}
              {i % 6 === 0 && label(...polar(5 * i, 250), i * 5)}
            </g>
          ))}
          {ray(0, 205)}
          {ray(a, 205)}
          {ray(a / 2, 175, orange)}
        </g>
      )
    case 'line':
      return result(
        `Расстояние = ${Math.abs(a - b)}     Сумма = ${a + b}`,
        <>
          {segment(32, 190, 608, 190, ink)}
          {seq(11).map((i) => (
            <g key={i}>
              {segment(70 + 50 * i, 184, 70 + 50 * i, 196)}
              {label(70 + 50 * i, 225, i - 5)}
            </g>
          ))}
          {segment(320 + 50 * a, 190, 320 + 50 * b, 190, mint)}
          {disk(320 + 50 * a, 190, 8, orange)}
          {disk(320 + 50 * b, 190, 8, violet)}
        </>
      )
    case 'fraction': {
      const n = Math.max(1, Math.ceil(a / b)),
        cols = Math.min(n, 4),
        r = Math.min(145, 270 / cols, 155 / Math.ceil(n / cols))
      return result(
        `${a} / ${b} ≈ ${round(a / b)}`,
        seq(n).map((i) => (
          <g
            key={i}
            transform={`translate(${320 + ((i % cols) - (cols - 1) / 2) * 2.2 * r} ${190 + (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * 2.2 * r})`}
          >
            {disk(0, 0, r, i * b + b <= a ? pale : 'white')}
            {b > 1 &&
              seq(b).map((j) => (
                <path
                  key={j}
                  transform={`rotate(${(j * 360) / b})`}
                  d={`M0 0 L0 ${-r} A${r} ${r} 0 0 1 ${r * Math.sin((2 * Math.PI) / b)} ${-r * Math.cos((2 * Math.PI) / b)}Z`}
                  fill={i * b + j < a ? pale : 'white'}
                  stroke={violet}
                />
              ))}
          </g>
        ))
      )
    }
    case 'count':
      return result(
        `${a} = ${Math.floor(a / b)} × ${b} + ${a % b}`,
        seq(a).map((i) => (
          <circle
            key={i}
            cx={95 + 50 * (i % 10)}
            cy={65 + 50 * Math.floor(i / 10)}
            r={14}
            fill={i >= a - (a % b) ? orange : Math.floor(i / b) % 2 ? mint : violet}
          />
        ))
      )
    case 'digits': {
      const digits = String(a).padStart(b + 1, '0')
      return result(
        String(a / 10 ** b).replace('.', ','),
        digits.split('').map((digit, i) => {
          const x = 320 + 90 * (i - digits.length / 2),
            power = digits.length - b - i - 1
          return (
            <g key={i}>
              {box(x, 145, 90, 90, power < 0 ? '#d1faf2' : pale)}
              {label(x + 45, 127, 10 ** power >= 1 ? 10 ** power : '1/' + 10 ** -power)}
              {label(x + 45, 198, digit)}
              {power === 0 && b > 0 && label(x + 90, 249, ',')}
            </g>
          )
        })
      )
    }
    case 'percent':
      return result(
        `${a}% от ${b} = ${round((a * b) / 100)}`,
        <>
          {box(70, 150, 500, 78, 'white')}
          {box(70, 150, a * 5, 78, pale)}
          {label(320, 128, a + '%')}
        </>
      )
    case 'clock': {
      const diff = Math.abs((a % 12) * 30 - 5.5 * b)
      return result(
        `${String(a).padStart(2, '0')}:${String(b).padStart(2, '0')}     Угол ${Math.min(diff, 360 - diff)}°`,
        <>
          {disk(320, 190, 168)}
          {seq(12).map((i) => (
            <g key={i}>{label(...polar(90 - i * 30, 142), i || 12)}</g>
          ))}
          {ray(90 - 30 * a - b / 2, 90)}
          {ray(90 - 6 * b, 124, orange)}
          {disk(320, 190, 5, ink)}
        </>
      )
    }
    case 'prime': {
      const divisors = seq(a)
          .map((i) => i + 1)
          .filter((i) => a % i === 0),
        gcd = Math.max(...divisors.filter((i) => b % i === 0)),
        factors = []
      let rest = a
      for (let f = 2; f <= rest; f++)
        while (rest % f === 0) {
          factors.push(f)
          rest /= f
        }
      return result(
        `НОД (${a}, ${b}) = ${gcd}     НОК = ${(a * b) / gcd}`,
        <>
          {label(320, 68, a + ' = ' + factors.join(' × '))}
          {divisors.map((v, i) => {
            const x = 320 + ((i % 6) - Math.min(6, divisors.length) / 2) * 92
            return (
              <g key={i}>
                {box(x, 106 + 76 * Math.floor(i / 6), 84, 60, b % v === 0 ? '#cdf5ea' : pale)}
                {label(x + 42, 143 + 76 * Math.floor(i / 6), v)}
              </g>
            )
          })}
        </>
      )
    }
    case 'bars': {
      const w = (480 * a) / (a + b)
      return result(
        `Сумма = ${a + b}     Разность длин = ${Math.abs(a - b)}`,
        <>
          {box(80, 100, w, 56)}
          {box(80 + w, 100, 480 - w, 56, '#cdf5ea')}
          {label(80 + w / 2, 135, a)}
          {label(320 + w / 2, 135, b)}
          {box(80, 228, 480, 56, 'white')}
          {label(320, 263, a + b)}
        </>
      )
    }
    case 'area': {
      const u = (320 * a) / (a + b),
        v = 320 - u
      return result(
        `(${a} + ${b})² = ${a * a} + 2 × ${a * b} + ${b * b} = ${(a + b) ** 2}`,
        <g transform='translate(160 30)'>
          {box(0, 0, u, u)}
          {box(u, 0, v, u, '#cdf5ea')}
          {box(0, u, u, v, '#cdf5ea')}
          {box(u, u, v, v, '#ffe8cc')}
          {label(u / 2, u / 2 + 6, 'a²')}
          {label(u + v / 2, u / 2 + 6, 'ab')}
          {label(u / 2, u + v / 2 + 6, 'ab')}
          {label(u + v / 2, u + v / 2 + 6, 'b²')}
        </g>
      )
    }
    case 'parallel':
      return result(
        a === 90 ? 'Перпендикулярные прямые' : `Соответственные углы равны ${a}°`,
        <>
          {[-1, 1].map((i) => {
            const y = 190 + 18 * b * i
            return (
              <g key={i}>
                {segment(28, y, 612, y, ink)}
                {label(320 - (18 * b * i) / Math.tan(a * rad) + 29, y - 9, a + '°', orange)}
              </g>
            )
          })}
          {ray(a, Math.max(183, (18 * b) / Math.sin(a * rad) + 20))}
          {ray(a + 180, Math.max(183, (18 * b) / Math.sin(a * rad) + 20))}
        </>
      )
    case 'pyth': {
      const u = (310 * a) / (2 * a + b),
        v = (310 * b) / (2 * a + b)
      return result(
        `${a}² + ${b}² = ${a * a + b * b}     c ≈ ${round(Math.hypot(a, b))}`,
        <g transform={`translate(${320 - u} ${190 + u / 2})`}>
          {box(-v, -v, v, v, '#cdf5ea')}
          {box(0, 0, u, u, '#ffe8cc')}
          {shape([0, -v], [u, 0], [u + v, -u], [v, -v - u])}
          {label(-v / 2, -v / 2 + 6, b * b)}
          {label(u / 2, u / 2 + 6, a * a)}
          {label((u + v) / 2, -(u + v) / 2, a * a + b * b)}
        </g>
      )
    }
    case 'quad': {
      const x = 320 - 19 * (Math.min(0, d) + Math.max(a, b + d)),
        y = 190 + c * 19,
        z = x + 38 * d
      return result(
        `Средняя линия = ${(a + b) / 2}     S = ${((a + b) * c) / 2}`,
        <>
          {shape([x, y], [x + a * 38, y], [z + b * 38, 380 - y], [z, 380 - y])}
          {segment(x, y, z + b * 38, 380 - y, mint, true)}
          {segment(x + a * 38, y, z, 380 - y, mint, true)}
          {segment((x + z) / 2, 190, (x + z) / 2 + 19 * (a + b), 190, orange)}
        </>
      )
    }
    case 'polygon':
      return result(
        `Сторона ≈ ${round(2 * b * Math.sin(Math.PI / a))}     Апофема ≈ ${round(b * Math.cos(Math.PI / a))}`,
        <>
          {disk(320, 190, 150)}
          {shape(...seq(a).map((i) => [...polar(90 + (i * 360) / a)]))}
          {ray(90, 150)}
          {ray(90 + 180 / a, 150 * Math.cos(Math.PI / a), orange)}
        </>
      )
    case 'circle':
      return result(
        `Дуга ≈ ${round(b * a * rad)}     Хорда ≈ ${round(2 * b * Math.sin((a * rad) / 2))}     S ≈ ${round((b * b * a * rad) / 2)}`,
        <>
          {disk(320, 190, 150, a === 360 ? pale : 'white')}
          <path
            d={`M320 190H470 A150 150 0 ${a > 180 ? 1 : 0} 0 ${polar(a).join(' ')}Z`}
            fill={pale}
            stroke={violet}
            strokeWidth={3}
          />
          {segment(470, 190, ...polar(a), orange)}
        </>
      )
    case 'inscribed': {
      const pt = polar((360 + a) / 2)
      return result(
        `Центральный угол ${a}°     Вписанный угол ${a / 2}°`,
        <>
          {disk(320, 190, 150)}
          {ray(0, 150)}
          {ray(a, 150)}
          {segment(...pt, 470, 190, mint)}
          {segment(...pt, ...polar(a), mint)}
          <path
            d={`M470 190 A150 150 0 ${a > 180 ? 1 : 0} 0 ${polar(a).join(' ')}`}
            fill='none'
            stroke={orange}
            strokeWidth={5}
          />
        </>
      )
    }
    case 'tangent': {
      const r = Math.min(152, (520 * a) / (2 * a + b)),
        x = 320 - (r * b) / (2 * a),
        t = x + (r * a) / (a + b),
        h = Math.sqrt(r * r - (t - x) ** 2),
        end = x + (r * (a + b)) / a
      return result(
        `PT² = (${a + b})² − ${a}² = ${b * (2 * a + b)}`,
        <>
          {disk(x, 190, r)}
          {segment(x - r, 190, end, 190, ink, true)}
          {label(end + 12, 190, 'P')}
          {label(t, 179 - h, 'T')}
          {[-1, 1].map((i) => (
            <g key={i}>
              {segment(x, 190, t, 190 + i * h, orange)}
              {segment(t, 190 + i * h, end, 190)}
            </g>
          ))}
        </>
      )
    }
  }
}
