import { registerContent, type ItemProps } from '../registry'
import { lw } from '../../context'
import { INK, Txt, center, fam, large } from './common'

const DARK = '#4a4a4a'

function Kakuro({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const family = fam(ctx)
  const big = large(ctx)
  const rows: number = item.rows
  const cols: number = item.cols
  const cell = Math.min(rect.w / cols, rect.h / rows)
  const { x, y } = center(rect, cell * cols, cell * rows)
  const clueSize = cell * (big ? 0.34 : 0.3)
  return (
    <g>
      {item.grid.map((row: any[], r: number) =>
        row.map((c, k) => {
          const cx = x + k * cell
          const cy = y + r * cell
          if (c.t === 'w')
            return (
              <g key={`${r}-${k}`}>
                <rect x={cx} y={cy} width={cell} height={cell} fill="#fff" stroke={INK} strokeWidth={lw(0.8)} />
                {solution && (
                  <Txt x={cx + cell / 2} y={cy + cell * 0.54} size={cell * 0.55} family={family}>
                    {c.v}
                  </Txt>
                )}
              </g>
            )
          return (
            <g key={`${r}-${k}`}>
              <rect x={cx} y={cy} width={cell} height={cell} fill={DARK} stroke={INK} strokeWidth={lw(0.8)} />
              {c.t === 'c' && (
                <>
                  <line x1={cx} y1={cy} x2={cx + cell} y2={cy + cell} stroke="#fff" strokeWidth={lw(0.7)} />
                  {c.a != null && (
                    <Txt x={cx + cell * 0.72} y={cy + cell * 0.3} size={clueSize} family={family} weight={700} fill="#fff">
                      {c.a}
                    </Txt>
                  )}
                  {c.d != null && (
                    <Txt x={cx + cell * 0.3} y={cy + cell * 0.73} size={clueSize} family={family} weight={700} fill="#fff">
                      {c.d}
                    </Txt>
                  )}
                </>
              )}
            </g>
          )
        })
      )}
      <rect x={x} y={y} width={cell * cols} height={cell * rows} fill="none" stroke={INK} strokeWidth={lw(1.6)} />
    </g>
  )
}

registerContent('kakuro', {
  render: (p) => <Kakuro {...p} />,
  solution: (p) => <Kakuro {...p} solution />
})
