import { registerContent, type ItemProps } from '../registry'
import { lw } from '../../context'
import { InlineSvg } from '../../elements'
import { resAssetUrl } from '../../assets'
import { INK, Txt, fam } from './common'
import type { BookFormat } from '@/lib/model'

export function sceneColors(format: BookFormat): string[] {
  if (format.colorMode === 'color') return ['#ffffff', format.palette[1] ?? '#8ecae6', format.palette[2] ?? '#ffb4a2', format.palette[3] ?? '#cdb4db']
  return ['#ffffff', '#d9d9d9', '#a3a3a3', '#686868']
}

function Scene({ objs, x, y, w, h, sw, sh, colors }: { objs: any[]; x: number; y: number; w: number; h: number; sw: number; sh: number; colors: string[] }) {
  return (
    <svg x={x} y={y} width={w} height={h} viewBox={`0 0 ${sw} ${sh}`} overflow="hidden">
      <rect x={0} y={0} width={sw} height={sh} fill="#fff" />
      {objs.map((o, i) => {
        if (!o) return null
        const s = o.size
        const r = { x: o.x - s / 2, y: o.y - s / 2, w: s, h: s }
        const t = o.flip ? `translate(${o.x * 2} 0) scale(-1 1)` : undefined
        return (
          <g key={i} transform={t}>
            <InlineSvg url={resAssetUrl(`svg-assets/${o.file}`)} r={r} color={colors[o.color] ?? '#fff'} />
          </g>
        )
      })}
    </svg>
  )
}

function Differences({ ctx, rect, item, solution }: ItemProps & { solution?: boolean }) {
  const family = fam(ctx)
  const colors = sceneColors(ctx.format)
  const sw: number = item.w
  const sh: number = item.h
  const caption = 14
  const gap = 18
  if (solution) {
    const scale = Math.min(rect.w / sw, rect.h / sh)
    const w = sw * scale
    const h = sh * scale
    const x = rect.x + (rect.w - w) / 2
    const y = rect.y + (rect.h - h) / 2
    return (
      <g>
        <Scene objs={item.b} x={x} y={y} w={w} h={h} sw={sw} sh={sh} colors={colors} />
        <rect x={x} y={y} width={w} height={h} rx={6} fill="none" stroke={INK} strokeWidth={lw(1)} />
        <svg x={x} y={y} width={w} height={h} viewBox={`0 0 ${sw} ${sh}`}>
          {item.differences.map((d: any, i: number) => (
            <g key={i}>
              <circle cx={d.cx} cy={d.cy} r={d.r} fill="none" stroke={INK} strokeWidth={2.2 / scale} />
              <circle cx={d.cx} cy={d.cy} r={d.r + 4 / scale} fill="none" stroke="#fff" strokeWidth={1 / scale} />
              {d.from && <circle cx={d.from.cx} cy={d.from.cy} r={d.r * 0.8} fill="none" stroke={INK} strokeWidth={1.2 / scale} strokeDasharray={`${5 / scale} ${4 / scale}`} />}
            </g>
          ))}
        </svg>
      </g>
    )
  }
  const panelH = (rect.h - gap - caption * 2) / 2
  const scale = Math.min(rect.w / sw, panelH / sh)
  const w = sw * scale
  const h = sh * scale
  const x = rect.x + (rect.w - w) / 2
  const y1 = rect.y + caption
  const y2 = y1 + h + gap + caption
  return (
    <g>
      <Txt x={x} y={y1 - 4} size={10} family={family} anchor="start" baseline="auto" weight={600}>
        Dibujo A
      </Txt>
      <Scene objs={item.a} x={x} y={y1} w={w} h={h} sw={sw} sh={sh} colors={colors} />
      <rect x={x} y={y1} width={w} height={h} rx={6} fill="none" stroke={INK} strokeWidth={lw(1.2)} />
      <Txt x={x} y={y2 - 4} size={10} family={family} anchor="start" baseline="auto" weight={600}>
        Dibujo B · encuentra {item.count} diferencias
      </Txt>
      <Scene objs={item.b} x={x} y={y2} w={w} h={h} sw={sw} sh={sh} colors={colors} />
      <rect x={x} y={y2} width={w} height={h} rx={6} fill="none" stroke={INK} strokeWidth={lw(1.2)} />
    </g>
  )
}

registerContent('differences', {
  render: (p) => <Differences {...p} />,
  solution: (p) => <Differences {...p} solution />
})
