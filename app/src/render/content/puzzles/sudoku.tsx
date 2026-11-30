import { registerContent, type ItemProps } from '../registry'
import { lw } from '../../context'
import { INK, Txt, center, fam, large } from './common'

function Sudoku({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const n: number = item.size
  const big = large(ctx)
  const side = Math.min(rect.w, rect.h)
  const cell = side / n
  const { x, y } = center(rect, side, side)
  const family = fam(ctx)
  const lines = []
  for (let i = 0; i <= n; i++) {
    const thickV = i % item.boxCols === 0
    const thickH = i % item.boxRows === 0
    lines.push(<line key={`v${i}`} x1={x + i * cell} y1={y} x2={x + i * cell} y2={y + side} stroke={INK} strokeWidth={thickV ? lw(big ? 2.6 : 2) : lw(0.6)} />)
    lines.push(<line key={`h${i}`} x1={x} y1={y + i * cell} x2={x + side} y2={y + i * cell} stroke={INK} strokeWidth={thickH ? lw(big ? 2.6 : 2) : lw(0.6)} />)
  }
  return (
    <g>
      <rect x={x} y={y} width={side} height={side} fill="#fff" />
      {item.puzzle.map((row: number[], r: number) =>
        row.map((v, c) => {
          const given = v > 0
          const shown = given ? v : solution ? item.solution[r][c] : 0
          if (!shown) return null
          return (
            <Txt key={`${r}-${c}`} x={x + (c + 0.5) * cell} y={y + (r + 0.54) * cell} size={cell * (big ? 0.62 : 0.55)} family={family} weight={given ? 700 : 400} fill={given ? INK : '#6b6b6b'}>
              {shown}
            </Txt>
          )
        })
      )}
      {lines}
    </g>
  )
}

registerContent('sudoku', {
  render: (p) => <Sudoku {...p} />,
  solution: (p) => <Sudoku {...p} solution />
})
