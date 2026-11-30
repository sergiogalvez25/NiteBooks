import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Stage, Layer, Rect as KRect, Transformer, Line } from 'react-konva'
import type Konva from 'konva'
import { useEditor } from '@/store/editor'
import type { Book, Page, PageElement } from '@/lib/model'
import { contentArea, type PageGeometry, type Rect } from '@/lib/geometry'
import { snapBox, snapLines } from '@/lib/snap'
import { PageSvg } from '@/render/PageSvg'
import { Spinner } from '@/components/ui/primitives'

interface Props {
  book: Book
  page: Page
  geom: PageGeometry
  zoom: number
  showGuides: boolean
  busyLabel?: string
}

function boxOf(el: PageElement, content: Rect): Rect {
  return el.props?.autoFit ? content : { x: el.x, y: el.y, w: el.w, h: el.h }
}

export function CanvasEditor({ book, page, geom, zoom, showGuides, busyLabel }: Props) {
  const selectedId = useEditor((s) => s.selectedId)
  const { select, updateElement } = useEditor()
  const trRef = useRef<Konva.Transformer>(null)
  const layerRef = useRef<Konva.Layer>(null)
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] })
  const [hover, setHover] = useState<string | null>(null)
  const content = useMemo(() => contentArea(book.format, geom.live, page), [book.format, geom.live, page])
  const W = geom.width * zoom
  const H = geom.height * zoom
  const ox = geom.live.x
  const oy = geom.live.y

  const selected = page.elements.find((e) => e.id === selectedId)

  useEffect(() => {
    const tr = trRef.current
    if (!tr) return
    const node = selected && !selected.locked ? layerRef.current?.findOne(`#el-${selected.id}`) : null
    tr.nodes(node ? [node] : [])
    tr.getLayer()?.batchDraw()
  }, [selected, zoom, page])

  const others = useCallback(
    (id: string) => page.elements.filter((e) => e.id !== id && !e.props?.hidden).map((e) => boxOf(e, content)),
    [page.elements, content]
  )

  const onDragMove = (el: PageElement, e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target
    const box = boxOf(el, content)
    const raw = { x: node.x() / zoom - ox, y: node.y() / zoom - oy, w: box.w, h: box.h }
    if (el.rotation) return setGuides({ v: [], h: [] })
    const lines = snapLines([{ x: 0, y: 0, w: geom.live.w, h: geom.live.h }, content], others(el.id))
    const s = snapBox(raw, lines.v, lines.h, 6 / zoom)
    node.x((s.x + ox) * zoom)
    node.y((s.y + oy) * zoom)
    setGuides({ v: s.vertical, h: s.horizontal })
  }

  const commitNode = (el: PageElement, node: Konva.Node) => {
    const sx = node.scaleX()
    const sy = node.scaleY()
    const box = boxOf(el, content)
    const w = Math.max(4, (node.width() * sx) / zoom)
    const h = Math.max(4, (node.height() * sy) / zoom)
    node.scaleX(1)
    node.scaleY(1)
    updateElement(page.id, el.id, (cur) => ({
      ...cur,
      x: node.x() / zoom - ox,
      y: node.y() / zoom - oy,
      w: sx !== 1 || sy !== 1 ? w : box.w,
      h: sx !== 1 || sy !== 1 ? h : box.h,
      rotation: Math.round(node.rotation() * 100) / 100,
      props: { ...cur.props, autoFit: false }
    }))
  }

  return (
    <div className="relative page-shadow" style={{ width: W, height: H }} data-testid="canvas">
      <PageSvg book={book} page={page} geom={geom} physicalIndex={page.index} mode="editor" pixelWidth={W} showGuides={showGuides} />
      <div className="absolute inset-0">
        <Stage
          width={W}
          height={H}
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) select(null)
          }}
        >
          <Layer ref={layerRef}>
            {page.elements.map((el) => {
              if (el.props?.hidden) return null
              const b = boxOf(el, content)
              const isSel = el.id === selectedId
              return (
                <KRect
                  key={el.id}
                  id={`el-${el.id}`}
                  x={(b.x + ox) * zoom}
                  y={(b.y + oy) * zoom}
                  width={b.w * zoom}
                  height={b.h * zoom}
                  rotation={el.rotation}
                  fill="rgba(0,0,0,0.001)"
                  stroke={isSel ? '#6366f1' : hover === el.id ? 'rgba(99,102,241,0.55)' : undefined}
                  strokeWidth={isSel ? 1.5 : 1}
                  dash={el.locked ? [4, 3] : undefined}
                  draggable={!el.locked}
                  onMouseEnter={(e) => {
                    setHover(el.id)
                    const c = e.target.getStage()?.container()
                    if (c) c.style.cursor = el.locked ? 'not-allowed' : 'move'
                  }}
                  onMouseLeave={(e) => {
                    setHover(null)
                    const c = e.target.getStage()?.container()
                    if (c) c.style.cursor = 'default'
                  }}
                  onMouseDown={() => select(el.id)}
                  onTap={() => select(el.id)}
                  onDragStart={() => select(el.id)}
                  onDragMove={(e) => onDragMove(el, e)}
                  onDragEnd={(e) => {
                    setGuides({ v: [], h: [] })
                    commitNode(el, e.target)
                  }}
                  onTransformEnd={(e) => commitNode(el, e.target)}
                />
              )
            })}
            <Transformer
              ref={trRef}
              rotateEnabled
              keepRatio={selected?.type === 'image' || selected?.type === 'svg'}
              rotationSnaps={[0, 90, 180, 270]}
              anchorSize={8}
              anchorCornerRadius={2}
              borderStroke="#6366f1"
              anchorStroke="#6366f1"
              boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)}
            />
            {guides.v.map((x) => (
              <Line key={`v${x}`} points={[(x + ox) * zoom, 0, (x + ox) * zoom, H]} stroke="#ec4899" strokeWidth={1} dash={[4, 4]} listening={false} />
            ))}
            {guides.h.map((y) => (
              <Line key={`h${y}`} points={[0, (y + oy) * zoom, W, (y + oy) * zoom]} stroke="#ec4899" strokeWidth={1} dash={[4, 4]} listening={false} />
            ))}
          </Layer>
        </Stage>
      </div>
      {busyLabel && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px] animate-fade-in" data-testid="canvas-busy">
          <div className="flex items-center gap-2 rounded-full bg-background px-4 py-2 text-sm font-medium shadow-lg">
            <Spinner className="text-primary" /> {busyLabel}
          </div>
        </div>
      )}
    </div>
  )
}
