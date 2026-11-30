import type { ReactNode } from 'react'
import type { Rect } from '@/lib/geometry'
import { KINDS } from '@/lib/kinds'
import { fontFamily } from '../fonts'
import type { ContentProps } from '../context'
import { contentRegistry } from './registry'
import { TitlePage, CopyrightPage, InstructionsPage, BelongsToPage, ColoringBackPage } from './extras'
import { gridCells } from '../layout'
import './all'

function Label({ rect, text, family }: { rect: Rect; text: string; family: string }) {
  return (
    <text x={rect.x} y={rect.y} fontFamily={family} fontSize={10} fontWeight={700} fill="#333" dominantBaseline="text-before-edge">
      {text}
    </text>
  )
}

function Placeholder({ ctx, rect }: ContentProps) {
  if (ctx.mode === 'print') return null
  const label = ctx.page.role === 'solution' ? 'Las soluciones aparecerán cuando generes los pasatiempos' : 'Página pendiente de generar'
  return (
    <g data-placeholder="1">
      <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={10} fill="#f4f4f6" stroke="#c9c9d1" strokeDasharray="6 5" strokeWidth={1} />
      <text x={rect.x + rect.w / 2} y={rect.y + rect.h / 2} textAnchor="middle" fontSize={13} fill="#8a8a96" fontFamily="'Inter UI', sans-serif">
        {label}
      </text>
    </g>
  )
}

function SolutionsContent({ ctx, rect }: ContentProps) {
  const refs = ctx.page.solutionRefs ?? []
  const family = fontFamily(ctx.format.fonts.body)
  const cells = gridCells(rect, Math.max(1, refs.length), 18)
  const missing = refs.some((r) => !ctx.book.pages.find((p) => p.id === r.pageId)?.generated)
  if (refs.length === 0 || missing) return <Placeholder ctx={ctx} rect={rect} />
  return (
    <g>
      {refs.map((r, i) => {
        const src = ctx.book.pages.find((p) => p.id === r.pageId)!
        const renderer = contentRegistry[src.kind]
        const item = src.generated?.items?.[r.item]
        const cell = cells[i]
        const num = (src.number ?? 1) + r.item
        const inner = { x: cell.x, y: cell.y + 16, w: cell.w, h: cell.h - 16 }
        return (
          <g key={`${r.pageId}-${r.item}`}>
            <Label rect={cell} text={`${KINDS[src.kind].label} nº ${num}`} family={family} />
            {renderer?.solution && item ? renderer.solution({ ctx: { ...ctx, page: src }, rect: inner, item, index: r.item }) : null}
          </g>
        )
      })}
    </g>
  )
}

export function PageContent({ ctx, rect }: ContentProps): ReactNode {
  const { page } = ctx
  switch (page.kind) {
    case 'title_page':
      return <TitlePage ctx={ctx} rect={rect} />
    case 'copyright':
      return <CopyrightPage ctx={ctx} rect={rect} />
    case 'instructions':
      return <InstructionsPage ctx={ctx} rect={rect} />
    case 'belongs_to':
      return <BelongsToPage ctx={ctx} rect={rect} />
    case 'coloring_back':
      return <ColoringBackPage ctx={ctx} rect={rect} />
    case 'blank':
    case 'cover_image': // drawn by PageSvg (it may cover the whole page)
      return null
    case 'solutions':
      return <SolutionsContent ctx={ctx} rect={rect} />
  }
  const renderer = contentRegistry[page.kind]
  const items: any[] = page.generated?.items ?? []
  if (!renderer || items.length === 0) return <Placeholder ctx={ctx} rect={rect} />
  const family = fontFamily(ctx.format.fonts.body)
  const cells = gridCells(rect, items.length)
  return (
    <g>
      {items.map((item, i) => {
        const cell = cells[i]
        const labelled = items.length > 1
        const inner = labelled ? { x: cell.x, y: cell.y + 16, w: cell.w, h: cell.h - 16 } : cell
        return (
          <g key={i}>
            {labelled && <Label rect={cell} text={`nº ${(page.number ?? 1) + i}`} family={family} />}
            {renderer.render({ ctx, rect: inner, item, index: i })}
          </g>
        )
      })}
    </g>
  )
}
