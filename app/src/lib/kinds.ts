import type { BookType, ContentKind, PageKind } from './model'

export interface KindInfo {
  label: string
  /** Plural label for headings/counters. */
  plural: string
  hasSolution: boolean
  bookType: BookType | null
}

export const KINDS: Record<PageKind, KindInfo> = {
  wordsearch: { label: 'Sopa de letras', plural: 'Sopas de letras', hasSolution: true, bookType: 'puzzles' },
  sudoku: { label: 'Sudoku', plural: 'Sudokus', hasSolution: true, bookType: 'puzzles' },
  maze: { label: 'Laberinto', plural: 'Laberintos', hasSolution: true, bookType: 'puzzles' },
  crossword: { label: 'Crucigrama', plural: 'Crucigramas', hasSolution: true, bookType: 'puzzles' },
  kakuro: { label: 'Kakuro', plural: 'Kakuros', hasSolution: true, bookType: 'puzzles' },
  arrowword: { label: 'Autodefinido', plural: 'Autodefinidos', hasSolution: true, bookType: 'puzzles' },
  differences: { label: 'Encuentra las diferencias', plural: 'Diferencias', hasSolution: true, bookType: 'puzzles' },
  handwriting: { label: 'Caligrafía', plural: 'Fichas de caligrafía', hasSolution: false, bookType: 'handwriting' },
  coloring: { label: 'Dibujo para colorear', plural: 'Dibujos', hasSolution: false, bookType: 'coloring' },
  cover_image: { label: 'Portada', plural: 'Portadas', hasSolution: false, bookType: null },
  title_page: { label: 'Portadilla', plural: 'Portadillas', hasSolution: false, bookType: null },
  copyright: { label: 'Copyright', plural: 'Copyright', hasSolution: false, bookType: null },
  instructions: { label: 'Instrucciones', plural: 'Instrucciones', hasSolution: false, bookType: null },
  belongs_to: { label: 'Este libro pertenece a…', plural: 'Pertenece a', hasSolution: false, bookType: null },
  blank: { label: 'Página en blanco', plural: 'En blanco', hasSolution: false, bookType: null },
  coloring_back: { label: 'Reverso (a una cara)', plural: 'Reversos', hasSolution: false, bookType: null },
  solutions: { label: 'Soluciones', plural: 'Soluciones', hasSolution: false, bookType: null }
}

export const PUZZLE_KINDS: ContentKind[] = ['wordsearch', 'sudoku', 'maze', 'crossword', 'kakuro', 'arrowword', 'differences']

export function contentKindsFor(type: BookType): ContentKind[] {
  if (type === 'puzzles') return PUZZLE_KINDS
  if (type === 'handwriting') return ['handwriting']
  return ['coloring']
}

/** Default generator parameters per content kind. */
export function defaultParams(kind: PageKind): Record<string, any> {
  switch (kind) {
    case 'wordsearch':
      return {
        rows: 15,
        cols: 15,
        wordCount: 15,
        wordlistId: '',
        theme: '',
        words: [] as string[],
        directions: { horizontal: true, vertical: true, diagonal: true, reversed: false },
        listColumns: 3,
        alphabetical: true,
        largePrint: false
      }
    case 'sudoku':
      return { size: 9, difficulty: 'medium', largePrint: false }
    case 'maze':
      return { shape: 'rect', rows: 18, cols: 14, rings: 10, difficulty: 'medium', algorithm: 'backtracker' }
    case 'crossword':
      return { maxSize: 13, wordCount: 12, clueListId: '', theme: '', entries: [] as string[], largePrint: false }
    case 'kakuro':
      return { rows: 8, cols: 8, difficulty: 'medium', largePrint: false }
    case 'arrowword':
      return { rows: 9, cols: 8, clueListId: '', theme: '', largePrint: false }
    case 'differences':
      return { count: 7, objectCount: 14, types: ['remove', 'color', 'move', 'flip', 'resize'], assetIds: [] as string[] }
    case 'handwriting':
      return {
        exercise: 'letters',
        title: '',
        fontId: 'playwrite-es',
        guide: 'montessori',
        rowHeightPt: 54,
        rowGapPt: 14,
        content: '',
        wordlistId: '',
        copies: 4,
        fade: true,
        traceStyle: 'dashed',
        freeSpace: true,
        startDot: false,
        strokes: ['lines', 'waves', 'loops', 'zigzag', 'spirals'],
        case: 'lower'
      }
    case 'coloring':
      return {
        source: 'mandala',
        title: '',
        phrase: '',
        lineWidthPt: 1.2,
        mandala: { style: 'variado', axes: 0, layers: 0, motifs: ['petal', 'leaf', 'drop', 'arc', 'dots'], complexity: 3 },
        pattern: { tiling: 'hexagon', shape: 'circle', fill: 'zentangle', density: 3 },
        christmas: { motif: 'auto', complexity: 3, background: true },
        importFile: null,
        cleanup: { threshold: 15, blockSize: 31, denoise: 40, minLineWidth: 1, closeGaps: 2, vectorize: true },
        aiGenerated: false
      }
    case 'cover_image':
      return { file: null, naturalW: 0, naturalH: 0, fit: 'page', aiGenerated: null }
    case 'title_page':
      return { title: '', subtitle: '', author: '' }
    case 'copyright':
      return {
        text:
          '© {year} {author}. Todos los derechos reservados.\n\nNinguna parte de este libro puede reproducirse sin permiso por escrito del autor, salvo para uso personal.\n\nPrimera edición.'
      }
    case 'instructions':
      return { title: 'Instrucciones', text: 'Escribe aquí cómo se resuelven los pasatiempos de este libro.' }
    case 'belongs_to':
      return { text: 'Este libro pertenece a' }
    case 'coloring_back':
      return {}
    case 'blank':
      return {}
    case 'solutions':
      return {}
  }
}
