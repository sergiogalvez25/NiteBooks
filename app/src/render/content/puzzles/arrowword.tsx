import { registerContent, type ItemProps } from '../registry'
import { lw } from '../../context'
import { fitFontSize, wrapText } from '../../text'
import { INK, Txt, center, fam, large } from './common'

const CLUE_BG = '#e8e8e8'

function ClueText({ x, y, w, h, text, family, max }: { x: number; y: number; w: number; h: number; text: string; family: string; max: number }) {
  const pad = Math.max(1.5, w * 0.05)
  const size = fitFontSize(text, family, max, 5.5, w - 2 * pad, h - 2 * pad, 1.08)
  const lines = wrapText(text, family, size, w - 2 * pad)
  const total = lines.length * size * 1.08
  const top = y + (h - total) / 2
  return (
    <text fontFamily={family} fontSize={size} fill={INK} textAnchor="middle">
      {lines.map((l, i) => (
        <tspan key={i} x={x + w / 2} y={top + (i + 0.82) * size * 1.08}>
          {l}
        </tspan>
      ))}
    </text>
  )
}

function Arrow({ x, y, dir, s }: { x: number; y: number; dir: 'right' | 'down'; s: number }) {
  const d = dir === 'right' ? `M${x} ${y - s}L${x + s * 1.3} ${y}L${x} ${y + s}Z` : `M${x - s} ${y}L${x + s} ${y}L${x} ${y + s * 1.3}Z`
  return <path d={d} fill={INK} />
}

function Arrowword({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const family = fam(ctx)
  const big = large(ctx)
  const rows: number = item.rows
  const cols: number = item.cols
  const cell = Math.min(rect.w / cols, rect.h / rows)
  const { x, y } = center(rect, cell * cols, cell * rows)
  const maxClue = big ? 11 : 9.5
  return (
    <g>
      {item.cells.map((row: any[], r: number) =>
        row.map((c, k) => {
          const cx = x + k * cell
          const cy = y + r * cell
          if (c.t === 'letter')
            return (
              <g key={`${r}-${k}`}>
                <rect x={cx} y={cy} width={cell} height={cell} fill="#fff" stroke={INK} strokeWidth={lw(0.8)} />
                {solution && (
                  <Txt x={cx + cell / 2} y={cy + cell * 0.56} size={cell * 0.55} family={family} weight={600}>
                    {c.ch}
                  </Txt>
                )}
              </g>
            )
          const clues: any[] = c.clues ?? []
          if (clues.length === 0) return <rect key={`${r}-${k}`} x={cx} y={cy} width={cell} height={cell} fill="#4a4a4a" stroke={INK} strokeWidth={lw(0.8)} />
          const parts = clues.length === 2 ? [clues.find((q) => q.dir === 'right'), clues.find((q) => q.dir === 'down')] : clues
          const h = cell / parts.length
          return (
            <g key={`${r}-${k}`}>
              <rect x={cx} y={cy} width={cell} height={cell} fill={CLUE_BG} stroke={INK} strokeWidth={lw(0.8)} />
              {parts.length === 2 && <line x1={cx} y1={cy + h} x2={cx + cell} y2={cy + h} stroke={INK} strokeWidth={lw(0.5)} />}
              {parts.map((q, i) => (
                <g key={i}>
                  {!solution && <ClueText x={cx} y={cy + i * h} w={cell} h={h} text={q.text} family={family} max={maxClue} />}
                  {solution && (
                    <Txt x={cx + cell / 2} y={cy + i * h + h / 2} size={Math.min(h * 0.45, cell * 0.2)} family={family} fill="#555">
                      {q.dir === 'right' ? '→' : '↓'}
                    </Txt>
                  )}
                </g>
              ))}
            </g>
          )
        })
      )}
      {/* Arrows go last so the neighbouring letter cells don't cover them. */}
      {item.cells.map((row: any[], r: number) =>
        row.map((c, k) => {
          if (c.t !== 'clue' || !c.clues?.length) return null
          const cx = x + k * cell
          const cy = y + r * cell
          const parts = c.clues.length === 2 ? [c.clues.find((q: any) => q.dir === 'right'), c.clues.find((q: any) => q.dir === 'down')] : c.clues
          const h = cell / parts.length
          const s = Math.max(2.2, cell * 0.06)
          return parts.map((q: any, i: number) =>
            q.dir === 'right' ? (
              <Arrow key={`a${r}-${k}-${i}`} x={cx + cell + 0.6} y={cy + i * h + h / 2} dir="right" s={s} />
            ) : (
              <Arrow key={`a${r}-${k}-${i}`} x={cx + cell / 2} y={cy + cell + 0.6} dir="down" s={s} />
            )
          )
        })
      )}
      <rect x={x} y={y} width={cell * cols} height={cell * rows} fill="none" stroke={INK} strokeWidth={lw(1.6)} />
    </g>
  )
}

registerContent('arrowword', {
  render: (p) => <Arrowword {...p} />,
  solution: (p) => <Arrowword {...p} solution />
})
