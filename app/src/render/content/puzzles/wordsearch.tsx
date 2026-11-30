import { registerContent, type ItemProps } from '../registry'
import { lw } from '../../context'
import { INK, Txt, fam, large } from './common'

function WordSearch({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const family = fam(ctx)
  const big = large(ctx)
  const rows: number = item.rows
  const cols: number = item.cols
  const words: string[] = item.words ?? []
  const listCols = Math.max(1, item.listColumns ?? 3)
  const listFont = solution ? 0 : Math.max(8, Math.min(big ? 15 : 12, rect.w / (listCols * 11)))
  const listRows = Math.ceil(words.length / listCols)
  const listH = solution ? 0 : listRows * listFont * 1.55 + listFont * 1.5
  const cell = Math.min(rect.w / cols, (rect.h - listH) / rows)
  const gw = cell * cols
  const gh = cell * rows
  const gx = rect.x + (rect.w - gw) / 2
  const gy = rect.y + Math.max(0, (rect.h - gh - listH) / 2)
  const letterSize = cell * (big ? 0.68 : 0.58)
  const inWord = new Set<string>()
  if (solution) for (const p of item.placements ?? []) for (let i = 0; i < p.word.length; i++) inWord.add(`${p.row + i * p.dr},${p.col + i * p.dc}`)

  return (
    <g>
      {solution &&
        (item.placements ?? []).map((p: any, i: number) => {
          const x1 = gx + (p.col + 0.5) * cell
          const y1 = gy + (p.row + 0.5) * cell
          const x2 = gx + (p.col + (p.word.length - 1) * p.dc + 0.5) * cell
          const y2 = gy + (p.row + (p.word.length - 1) * p.dr + 0.5) * cell
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={cell * 0.78} strokeLinecap="round" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ececec" strokeWidth={cell * 0.78 - lw(1) * 1.6} strokeLinecap="round" />
            </g>
          )
        })}
      <rect x={gx} y={gy} width={gw} height={gh} rx={cell * 0.25} fill="none" stroke={INK} strokeWidth={lw(big ? 1.4 : 1)} />
      {item.grid.map((row: string[], r: number) =>
        row.map((ch, c) => (
          <Txt
            key={`${r}-${c}`}
            x={gx + (c + 0.5) * cell}
            y={gy + (r + 0.54) * cell}
            size={letterSize}
            family={family}
            weight={big ? 700 : 500}
            fill={solution && !inWord.has(`${r},${c}`) ? '#b5b5b5' : INK}
          >
            {ch}
          </Txt>
        ))
      )}
      {!solution &&
        words.map((w, i) => {
          const col = Math.floor(i / listRows)
          const row = i % listRows
          const colW = gw / listCols
          const x = gx + col * colW + listFont * 1.2
          const y = gy + gh + listFont * 1.5 + row * listFont * 1.55
          return (
            <g key={w}>
              <rect x={x - listFont * 1.05} y={y + listFont * 0.24} width={listFont * 0.62} height={listFont * 0.62} rx={1.5} fill="none" stroke={INK} strokeWidth={lw(0.6)} />
              <Txt x={x} y={y} size={listFont} family={family} anchor="start" baseline="text-before-edge" weight={big ? 600 : 400}>
                {w}
              </Txt>
            </g>
          )
        })}
    </g>
  )
}

registerContent('wordsearch', {
  render: (p) => <WordSearch {...p} />,
  solution: (p) => <WordSearch {...p} solution />
})
