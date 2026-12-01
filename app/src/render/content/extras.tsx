import type { ContentProps } from '../context'
import { INK, lw } from '../context'
import { OrnamentShape, tint, titleInk, tone } from '../design'
import { fontFamily } from '../fonts'
import { TextBlock } from '../TextBlock'
import { fitFontSize } from '../text'
import { bookTitle, usesTatoeba } from '@/lib/model'
import { TATOEBA_ATTRIBUTION } from '@/lib/lexicon'

function fill(text: string, ctx: ContentProps['ctx']): string {
  const m = ctx.book.metadata.kdp
  // «Show the author» off: no name anywhere in the book ("© 2026. Todos los derechos…").
  const hidden = ctx.book.cover.generator?.showAuthor === false
  return text
    .replace(/\{year\}/g, String(new Date().getFullYear()))
    .replace(/ ?\{author\}/g, hidden ? '' : ` ${m.author || 'El autor'}`)
    .replace(/\{title\}/g, bookTitle(ctx.book))
}

export function TitlePage({ ctx, rect }: ContentProps) {
  const m = ctx.book.metadata.kdp
  const p = ctx.page.params
  const title = p.title || m.title || bookTitle(ctx.book)
  const subtitle = p.subtitle ?? m.subtitle
  // The cover option «show the author» also applies to the title page.
  const author = ctx.book.cover.generator?.showAuthor === false ? '' : p.author || m.author
  const tf = fontFamily(ctx.format.fonts.title)
  const bf = fontFamily(ctx.format.fonts.body)
  const f = ctx.format
  const d = f.design
  const titleSize = fitFontSize(title, tf, 40, 14, rect.w * 0.9, rect.h * 0.3, 1.15, 700)
  const top = rect.y + rect.h * 0.28
  const ink = titleInk(f)
  const a = tone(f, 1)
  const b = tone(f, 2)
  const cx = rect.x + rect.w / 2
  const orn = d?.ornament ?? 'none'
  const panel = d && (d.backdrop !== 'none' || ['banner', 'pill', 'ribbon', 'tab'].includes(d.header))
  const row = (y: number, n: number, size: number) =>
    Array.from({ length: n }, (_, i) => {
      const x = cx + (i - (n - 1) / 2) * size * 1.6
      const s = i === (n - 1) / 2 ? size * 1.3 : size * (1 - Math.abs(i - (n - 1) / 2) * 0.12)
      return <OrnamentShape key={`${y}-${i}`} kind={orn} x={x} y={y} size={s} fill={i % 2 ? b : a} fill2={i % 2 ? a : b} rotate={(i - 2) * 8} />
    })
  return (
    <g>
      {panel && <rect x={rect.x + rect.w * 0.04} y={top - 40} width={rect.w * 0.92} height={rect.h * 0.22 + (subtitle ? rect.h * 0.1 : 0) + 56} rx={18} fill={tint(f, 3, 0.35)} />}
      {orn !== 'none' && row(top - 70, 5, 18)}
      <TextBlock x={rect.x + rect.w * 0.05} y={top} w={rect.w * 0.9} text={title} family={tf} size={titleSize} weight={700} align="center" lineHeight={1.15} color={ink} />
      {subtitle && (
        <TextBlock x={rect.x + rect.w * 0.1} y={top + rect.h * 0.22} w={rect.w * 0.8} text={subtitle} family={bf} size={Math.max(11, titleSize * 0.42)} align="center" color="#333" />
      )}
      {orn === 'none' ? (
        <line x1={rect.x + rect.w * 0.4} x2={rect.x + rect.w * 0.6} y1={top - 18} y2={top - 18} stroke={d && d.titleColor === 'accent' ? a : INK} strokeWidth={lw(1)} />
      ) : (
        <g>
          <line x1={rect.x + rect.w * 0.3} x2={cx - 14} y1={top - 18} y2={top - 18} stroke={a} strokeWidth={lw(1)} />
          <line x1={cx + 14} x2={rect.x + rect.w * 0.7} y1={top - 18} y2={top - 18} stroke={a} strokeWidth={lw(1)} />
          <OrnamentShape kind={orn} x={cx} y={top - 18} size={14} fill={b} fill2={a} />
        </g>
      )}
      {orn !== 'none' && row(rect.y + rect.h * 0.72, 3, 14)}
      {author && <TextBlock x={rect.x} y={rect.y + rect.h * 0.82} w={rect.w} text={author} family={bf} size={14} align="center" />}
    </g>
  )
}

export function CopyrightPage({ ctx, rect }: ContentProps) {
  const text = fill(ctx.page.params.text ?? '', ctx)
  const bf = fontFamily(ctx.format.fonts.body)
  let extra = ctx.book.containsAI ? '\n\nAlgunas ilustraciones de este libro se han creado con ayuda de herramientas de inteligencia artificial.' : ''
  if (usesTatoeba(ctx.book)) extra += `\n\n${TATOEBA_ATTRIBUTION}`
  return <TextBlock x={rect.x} y={rect.y} w={rect.w} h={rect.h} valign="bottom" text={text + extra} family={bf} size={9} lineHeight={1.45} color="#222" />
}

export function InstructionsPage({ ctx, rect }: ContentProps) {
  const p = ctx.page.params
  const tf = fontFamily(ctx.format.fonts.title)
  const bf = fontFamily(ctx.format.fonts.body)
  return (
    <g>
      <TextBlock x={rect.x} y={rect.y + 10} w={rect.w} text={p.title || 'Instrucciones'} family={tf} size={24} weight={700} align="center" color={titleInk(ctx.format)} />
      {ctx.format.design?.ornament !== 'none' && ctx.format.design && (
        <g>
          <line x1={rect.x + rect.w * 0.3} x2={rect.x + rect.w / 2 - 12} y1={rect.y + 48} y2={rect.y + 48} stroke={tone(ctx.format, 1)} strokeWidth={lw(1)} />
          <line x1={rect.x + rect.w / 2 + 12} x2={rect.x + rect.w * 0.7} y1={rect.y + 48} y2={rect.y + 48} stroke={tone(ctx.format, 1)} strokeWidth={lw(1)} />
          <OrnamentShape kind={ctx.format.design.ornament} x={rect.x + rect.w / 2} y={rect.y + 48} size={12} fill={tone(ctx.format, 2)} fill2={tone(ctx.format, 1)} />
        </g>
      )}
      <TextBlock x={rect.x + 10} y={rect.y + 64} w={rect.w - 20} text={fill(p.text || '', ctx)} family={bf} size={12} lineHeight={1.5} />
    </g>
  )
}

export function BelongsToPage({ ctx, rect }: ContentProps) {
  const tf = fontFamily(ctx.format.fonts.title)
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h * 0.42
  const bw = rect.w * 0.8
  const bh = Math.min(rect.h * 0.32, 220)
  const f = ctx.format
  const orn = f.design?.ornament ?? 'none'
  const line = f.colorMode === 'color' && f.design && f.design.titleColor === 'accent' ? tone(f, 1) : INK
  const box = f.design && f.design.backdrop !== 'none' ? tint(f, 3, 0.35) : 'none'
  return (
    <g>
      <rect x={cx - bw / 2} y={cy - bh / 2} width={bw} height={bh} rx={18} fill={box} stroke={line} strokeWidth={lw(1.5)} />
      <rect x={cx - bw / 2 + 7} y={cy - bh / 2 + 7} width={bw - 14} height={bh - 14} rx={13} fill={box === 'none' ? 'none' : '#ffffff'} stroke={line} strokeWidth={lw(0.6)} strokeDasharray="3 3" />
      <TextBlock x={cx - bw / 2} y={cy - bh / 2 + bh * 0.2} w={bw} text={ctx.page.params.text || 'Este libro pertenece a'} family={tf} size={22} align="center" weight={600} color={titleInk(f)} />
      <line x1={cx - bw * 0.36} x2={cx + bw * 0.36} y1={cy + bh * 0.25} y2={cy + bh * 0.25} stroke={INK} strokeWidth={lw(0.8)} />
      {orn !== 'none' &&
        [0, 1, 2, 3, 4].map((i) => (
          <OrnamentShape key={`o${i}`} kind={orn} x={cx + (i - 2) * 30} y={cy - bh / 2 - 26} size={i === 2 ? 22 : 14} fill={i % 2 ? tone(f, 2) : tone(f, 1)} fill2={i % 2 ? tone(f, 1) : tone(f, 2)} rotate={(i - 2) * 10} />
        ))}
      {orn === 'none' && [0, 1, 2, 3, 4].map((i) => {
        const a = (Math.PI * 2 * i) / 5 - Math.PI / 2
        const r = 10
        const x = cx + (i - 2) * 26
        const y = cy - bh / 2 - 26
        return <circle key={i} cx={x + Math.cos(a)} cy={y} r={i === 2 ? r * 0.6 : r * 0.35} fill="none" stroke={INK} strokeWidth={lw(0.8)} />
      })}
    </g>
  )
}

export function ColoringBackPage({ ctx }: ContentProps) {
  if (ctx.book.plan.backStyle !== 'soft_pattern') return null
  const { live } = ctx.geom
  const dots = []
  const step = 18
  for (let y = step; y < live.h; y += step) for (let x = step; x < live.w; x += step) dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={0.9} fill="#e3e3e3" />)
  return <g>{dots}</g>
}
