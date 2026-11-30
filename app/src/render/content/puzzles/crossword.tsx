import { registerContent, type ItemProps } from '../registry'
import { lw } from '../../context'
import { wrapText } from '../../text'
import { INK, Txt, fam, large, titleFam } from './common'

interface Clue {
  num: number
  clue: string
  length: number
}

function layoutClues(list: Clue[], family: string, size: number, width: number) {
  const lines: { text: string; indent: boolean }[] = []
  for (const c of list) {
    const wrapped = wrapText(`${c.num}. ${c.clue} (${c.length})`, family, size, width)
    wrapped.forEach((t, i) => lines.push({ text: t, indent: i > 0 }))
  }
  return lines
}

function Crossword({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const family = fam(ctx)
  const big = large(ctx)
  const rows: number = item.rows
  const cols: number = item.cols
  const gap = 18
  const colW = (rect.w - gap) / 2
  let size = big ? 13 : 10.5
  let across: ReturnType<typeof layoutClues> = []
  let down: ReturnType<typeof layoutClues> = []
  let cluesH = 0
  if (!solution) {
    // shrink clue text until clues take at most 45% of the height (never below 7.5 pt)
    for (;;) {
      across = layoutClues(item.across, family, size, colW)
      down = layoutClues(item.down, family, size, colW)
      cluesH = (Math.max(across.length, down.length) + 2) * size * 1.3
      if (cluesH <= rect.h * 0.45 || size <= 7.5) break
      size -= 0.5
    }
  }
  const gridH = rect.h - cluesH - (solution ? 0 : 12)
  const cell = Math.min(rect.w / cols, gridH / rows)
  const gw = cell * cols
  const gh = cell * rows
  const gx = rect.x + (rect.w - gw) / 2
  const gy = rect.y + (solution ? (rect.h - gh) / 2 : 0)
  const numbers = new Map<string, number>((item.numbers ?? []).map((n: any) => [`${n.row},${n.col}`, n.num]))
  const numSize = Math.max(5.5, cell * 0.27)
  const head = titleFam(ctx)

  return (
    <g>
      {item.cells.map((row: (string | null)[], r: number) =>
        row.map((ch, c) =>
          ch ? (
            <g key={`${r}-${c}`}>
              <rect x={gx + c * cell} y={gy + r * cell} width={cell} height={cell} fill="#fff" stroke={INK} strokeWidth={lw(big ? 1.2 : 0.9)} />
              {numbers.has(`${r},${c}`) && (
                <Txt x={gx + c * cell + cell * 0.08} y={gy + r * cell + cell * 0.06} size={numSize} family={family} anchor="start" baseline="text-before-edge">
                  {numbers.get(`${r},${c}`)}
                </Txt>
              )}
              {solution && (
                <Txt x={gx + (c + 0.5) * cell} y={gy + (r + 0.6) * cell} size={cell * 0.55} family={family} weight={600}>
                  {ch}
                </Txt>
              )}
            </g>
          ) : null
        )
      )}
      {!solution &&
        ([
          ['Horizontales', across, rect.x],
          ['Verticales', down, rect.x + colW + gap]
        ] as const).map(([title, lines, x]) => {
          const top = gy + gh + 12
          return (
            <g key={title}>
              <Txt x={x} y={top} size={size * 1.1} family={head} weight={700} anchor="start" baseline="text-before-edge">
                {title}
              </Txt>
              {lines.map((l, i) => (
                <Txt key={i} x={x + (l.indent ? size * 1.2 : 0)} y={top + (i + 1.5) * size * 1.3} size={size} family={family} anchor="start" baseline="text-before-edge">
                  {l.text}
                </Txt>
              ))}
            </g>
          )
        })}
    </g>
  )
}

registerContent('crossword', {
  render: (p) => <Crossword {...p} />,
  solution: (p) => <Crossword {...p} solution />
})
