import { registerContent, type ItemProps } from '../registry'
import { INK, fam } from './common'

function Maze({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const [vx, vy, vw, vh] = item.viewBox as number[]
  const labelSpace = item.shape === 'circular' ? 0 : 0
  const scale = Math.min(rect.w / vw, (rect.h - labelSpace) / vh)
  const w = vw * scale
  const h = vh * scale
  const x = rect.x + (rect.w - w) / 2
  const y = rect.y + (rect.h - h) / 2
  const unitPt = 10 * scale
  const wallPt = Math.min(2.2, Math.max(0.8, unitPt * 0.11))
  const sw = wallPt / scale
  const family = fam(ctx)
  const labelPt = Math.max(7, Math.min(11, unitPt * 0.9))
  const ent = item.entrance
  const ex = item.exit
  const arrow = (px: number, py: number, dir: 'down' | 'up', key: string) => {
    const s = Math.max(3.5, 5)
    const d = dir === 'down' ? `M${px - s} ${py - s}L${px + s} ${py - s}L${px} ${py + s * 0.6}Z` : `M${px - s} ${py + s}L${px + s} ${py + s}L${px} ${py - s * 0.6}Z`
    return <path key={key} d={d} fill={INK} />
  }
  return (
    <svg x={x} y={y} width={w} height={h} viewBox={`${vx} ${vy} ${vw} ${vh}`} overflow="visible">
      {solution && <path d={item.solution} fill="none" stroke="#8c8c8c" strokeWidth={Math.max(1.4, unitPt * 0.28) / scale} strokeLinecap="round" strokeLinejoin="round" />}
      <path d={item.walls} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="square" strokeLinejoin="miter" />
      {item.shape === 'circular' ? (
        <>
          <circle cx={ent.x} cy={ent.y} r={2.2} fill={INK} />
          <text x={ent.x} y={ent.y + 6} fontSize={labelPt / scale} fontFamily={family} textAnchor="middle" fill={INK} dominantBaseline="hanging">
            Entrada
          </text>
          <circle cx={ex.x} cy={ex.y} r={2.2} fill={INK} />
        </>
      ) : (
        <>
          {arrow(ent.x, ent.y - 2.5, 'down', 'ea')}
          {arrow(ex.x, ex.y + 3.5, 'down', 'xa')}
          <text x={ent.x + 8} y={ent.y - 3} fontSize={labelPt / scale} fontFamily={family} fill={INK} dominantBaseline="central">
            Entrada
          </text>
          <text x={ex.x + 8} y={ex.y + 3} fontSize={labelPt / scale} fontFamily={family} fill={INK} dominantBaseline="central">
            Salida
          </text>
        </>
      )}
    </svg>
  )
}

registerContent('maze', {
  render: (p) => <Maze {...p} />,
  solution: (p) => <Maze {...p} solution />
})
