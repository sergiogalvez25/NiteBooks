import { useMemo } from 'react'
import { registerContent, type ItemProps } from './registry'
import { fontFamily, fontInfo, useFontsVersion } from '../fonts'
import { measureText } from '../text'
import { lw } from '../context'
import { layoutWorksheet, DEFAULT_METRICS, type GuideType } from '@/lib/handwriting'
import { strokePath, type StrokePattern } from '@/lib/strokes'

const INK = '#111111'

function Guides({ x, y, w, guide, rowH, type }: { x: number; y: number; w: number; guide: ReturnType<typeof layoutWorksheet>['guide']; rowH: number; type: GuideType }) {
  const band = type === 'montessori' ? <rect x={x} y={y + guide.xTop} width={w} height={guide.baseline - guide.xTop} fill="#f3f3f3" /> : null
  const verticals =
    type === 'grid' && guide.gridStep
      ? Array.from({ length: Math.floor(w / guide.gridStep) + 1 }, (_, i) => (
          <line key={`v${i}`} x1={x + i * guide.gridStep!} y1={y} x2={x + i * guide.gridStep!} y2={y + rowH} stroke="#c9c9c9" strokeWidth={0.5} />
        ))
      : null
  return (
    <g>
      {band}
      {verticals}
      {guide.lines.map((l, i) => {
        const style =
          l.kind === 'base'
            ? { stroke: '#5a5a5a', w: 0.8, dash: undefined }
            : l.kind === 'x'
              ? { stroke: '#a8a8a8', w: 0.6, dash: type === 'grid' ? undefined : '3 2' }
              : { stroke: '#a8a8a8', w: 0.6, dash: undefined }
        return <line key={i} x1={x} y1={y + l.y} x2={x + w} y2={y + l.y} stroke={style.stroke} strokeWidth={lw(style.w)} strokeDasharray={style.dash} />
      })}
    </g>
  )
}

function Handwriting({ ctx, rect, item }: ItemProps) {
  const fontsV = useFontsVersion()
  const p = ctx.page.params
  const family = fontFamily(p.fontId)
  const metrics = fontInfo(p.fontId)?.metrics ?? DEFAULT_METRICS
  const layout = useMemo(
    () =>
      layoutWorksheet({
        exercise: item.exercise,
        entries: item.entries ?? [],
        strokes: (item.strokes ?? []) as StrokePattern[],
        width: rect.w,
        height: rect.h,
        rowH: p.rowHeightPt ?? 54,
        rowGap: p.rowGapPt ?? 14,
        copies: p.copies ?? 4,
        fade: p.fade !== false,
        freeSpace: p.freeSpace !== false,
        guide: (p.guide ?? 'montessori') as GuideType,
        metrics,
        measure: (t, s) => measureText(t, family, s)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [item, rect.w, rect.h, p.rowHeightPt, p.rowGapPt, p.copies, p.fade, p.freeSpace, p.guide, family, metrics, fontsV]
  )
  const fs = layout.fontSize
  const dashed = (p.traceStyle ?? 'dashed') === 'dashed'
  const traceW = lw(Math.max(0.5, fs * 0.028))
  return (
    <g>
      {layout.rows.map((row, ri) => {
        const y = rect.y + row.y
        const base = y + layout.guide.baseline
        return (
          <g key={ri}>
            <Guides x={rect.x} y={y} w={rect.w} guide={layout.guide} rowH={row.height} type={(p.guide ?? 'montessori') as GuideType} />
            {row.strokes.map((s, si) => (
              <path
                key={si}
                d={strokePath(s.pattern, rect.x + s.x, s.width, y + layout.guide.xTop - (layout.guide.baseline - layout.guide.xTop) * 0.55, base)}
                fill="none"
                stroke={s.role === 'model' ? INK : dashed ? '#4d4d4d' : '#9c9c9c'}
                strokeOpacity={s.opacity}
                strokeWidth={s.role === 'model' ? lw(1.8) : dashed ? lw(1.1) : lw(1.8)}
                strokeDasharray={s.role === 'trace' && dashed ? '2.2 2.6' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {row.items.map((it, ii) => {
              const size = fs * it.scale
              const common = { x: rect.x + it.x, y: base, fontFamily: family, fontSize: size }
              if (it.role === 'model') return <text key={ii} {...common} fill={INK}>{it.text}</text>
              return (
                <g key={ii}>
                  {dashed ? (
                    <text {...common} fill="none" stroke="#3d3d3d" strokeOpacity={it.opacity} strokeWidth={traceW} strokeDasharray={`${(fs * 0.055).toFixed(2)} ${(fs * 0.045).toFixed(2)}`} strokeLinecap="round">
                      {it.text}
                    </text>
                  ) : (
                    <text {...common} fill="#9c9c9c" fillOpacity={it.opacity}>
                      {it.text}
                    </text>
                  )}
                  {p.startDot && <circle cx={rect.x + it.x + size * 0.04} cy={base - (layout.guide.baseline - layout.guide.xTop) * 0.92} r={Math.max(1.2, size * 0.035)} fill={INK} fillOpacity={Math.min(1, it.opacity + 0.2)} />}
                </g>
              )
            })}
          </g>
        )
      })}
    </g>
  )
}

registerContent('handwriting', { render: (p) => <Handwriting {...p} /> })
