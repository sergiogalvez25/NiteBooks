/**
 * Extra sheets of the printable PDFs (Etsy / Gumroad): a closing "thank you" page with the
 * personal-use terms. Drawn at trim size (pt) with the template's look.
 */
import type { Book } from '@/lib/model'
import { fontFamily } from './fonts'
import { TextBlock } from './TextBlock'
import { Frame, OrnamentShape, titleInk, tone, tint } from './design'
import { fitFontSize } from './text'

export function thanksText(book: Book): { title: string; body: string; footer: string } {
  const k = book.metadata.kdp
  const title = k.title.trim() || 'este libro'
  return {
    title: '¡Gracias por tu compra!',
    body: [
      `Esperamos que disfrutes de «${title}».`,
      'Este archivo es para uso personal: puedes imprimirlo tantas veces como quieras para ti, tu familia o tu clase.',
      'No está permitido revender, compartir ni distribuir el archivo, ni todo ni en parte, ni subirlo a otras webs.',
      'Si te ha gustado, una reseña nos ayuda muchísimo a seguir creando.'
    ].join('\n\n'),
    footer: `© ${new Date().getFullYear()} ${book.cover.generator?.showAuthor === false ? '' : k.author.trim()}`.trim()
  }
}

export function ThanksPage({ book, width }: { book: Book; width: number }) {
  const f = book.format
  const W = f.trimWidthPt
  const H = f.trimHeightPt
  const m = Math.min(W, H) * 0.09
  const t = thanksText(book)
  const tf = fontFamily(f.fonts.title)
  const bf = fontFamily(f.fonts.body)
  const box = { x: m, y: m, w: W - 2 * m, h: H - 2 * m }
  const inner = { x: box.x + box.w * 0.1, w: box.w * 0.8 }
  const titleSize = fitFontSize(t.title, tf, 34, 16, inner.w, 90, 1.1, 700)
  const orn = f.design?.ornament && f.design.ornament !== 'none' ? f.design.ornament : 'stars'
  const a = tone(f, 1)
  const b = tone(f, 2)
  const frameFormat = { ...f, frame: { ...f.frame, style: f.frame.style === 'none' ? ('rounded' as const) : f.frame.style, widthPt: Math.max(1, f.frame.widthPt) } }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`} data-printable="thanks">
      <rect width={W} height={H} fill="#ffffff" />
      <g transform={`translate(${box.x} ${box.y})`}>
        <Frame format={frameFormat} w={box.w} h={box.h} fill={tint(f, 3, 0.6)} />
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <OrnamentShape key={i} kind={orn} x={W / 2 + (i - 2) * 30} y={box.y + box.h * 0.16} size={i === 2 ? 24 : 15} fill={i % 2 ? b : a} fill2={i % 2 ? a : b} rotate={(i - 2) * 10} />
      ))}
      <TextBlock x={inner.x} y={box.y + box.h * 0.22} w={inner.w} h={90} valign="middle" text={t.title} family={tf} size={titleSize} weight={700} align="center" lineHeight={1.1} color={titleInk(f)} />
      <TextBlock x={inner.x} y={box.y + box.h * 0.22 + 110} w={inner.w} text={t.body} family={bf} size={Math.max(10, Math.min(13, W / 46))} align="center" lineHeight={1.55} color="#222" />
      {t.footer && <TextBlock x={inner.x} y={box.y + box.h - 46} w={inner.w} text={t.footer} family={bf} size={10} align="center" color="#555" />}
    </svg>
  )
}
