import type { Rect } from '@/lib/geometry'
import { fontFamily } from '../../fonts'
import type { RenderCtx } from '../../context'

export const INK = '#111111'

export function fam(ctx: RenderCtx): string {
  return fontFamily(ctx.format.fonts.body)
}

export function titleFam(ctx: RenderCtx): string {
  return fontFamily(ctx.format.fonts.title)
}

export function large(ctx: RenderCtx): boolean {
  return !!ctx.page.params?.largePrint
}

/** Center a w×h box inside rect. */
export function center(rect: Rect, w: number, h: number): { x: number; y: number } {
  return { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2 }
}

export function Txt({
  x,
  y,
  size,
  children,
  family,
  weight = 400,
  anchor = 'middle',
  baseline = 'central',
  fill = INK
}: {
  x: number
  y: number
  size: number
  children: React.ReactNode
  family: string
  weight?: number
  anchor?: 'start' | 'middle' | 'end'
  baseline?: 'central' | 'text-before-edge' | 'auto' | 'hanging'
  fill?: string
}) {
  return (
    <text x={x} y={y} fontSize={size} fontFamily={family} fontWeight={weight} textAnchor={anchor} dominantBaseline={baseline} fill={fill}>
      {children}
    </text>
  )
}
