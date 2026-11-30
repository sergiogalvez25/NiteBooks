import { memo } from 'react'
import { wrapText } from './text'

export interface TextBlockProps {
  x: number
  y: number
  w: number
  h?: number
  text: string
  family: string
  size: number
  color?: string
  align?: 'left' | 'center' | 'right'
  weight?: number
  italic?: boolean
  lineHeight?: number
  valign?: 'top' | 'middle' | 'bottom'
}

/** Multi-line wrapped SVG text. */
export const TextBlock = memo(function TextBlock({
  x,
  y,
  w,
  h,
  text,
  family,
  size,
  color = '#111',
  align = 'left',
  weight = 400,
  italic,
  lineHeight = 1.25,
  valign = 'top'
}: TextBlockProps) {
  const lines = wrapText(text, family, size, w, weight)
  const total = lines.length * size * lineHeight
  let top = y
  if (h !== undefined && valign === 'middle') top = y + (h - total) / 2
  if (h !== undefined && valign === 'bottom') top = y + h - total
  const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start'
  const ax = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x
  return (
    <text
      x={ax}
      y={top}
      fontFamily={family}
      fontSize={size}
      fontWeight={weight}
      fontStyle={italic ? 'italic' : undefined}
      fill={color}
      textAnchor={anchor}
      dominantBaseline="text-before-edge"
    >
      {lines.map((l, i) => (
        <tspan key={i} x={ax} y={top + i * size * lineHeight + (lineHeight - 1) * size * 0.5}>
          {l || ' '}
        </tspan>
      ))}
    </text>
  )
})
