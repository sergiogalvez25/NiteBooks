import { Puzzle, PenLine, Palette, type LucideIcon } from 'lucide-react'
import type { BookType } from '@/lib/model'

export interface BookTypeMeta {
  type: BookType
  label: string
  icon: LucideIcon
  description: string
  long: string
  text: string
  bg: string
  softBg: string
  ring: string
  gradient: string
}

export const BOOK_TYPES: Record<BookType, BookTypeMeta> = {
  puzzles: {
    type: 'puzzles',
    label: 'Pasatiempos',
    icon: Puzzle,
    description: 'Sopas de letras, sudokus, laberintos, crucigramas, kakuros, autodefinidos y diferencias.',
    long: 'Combina varios tipos de pasatiempo en un mismo libro, con soluciones generadas automáticamente, opción de letra grande y numeración por tipo.',
    text: 'text-puzzles',
    bg: 'bg-puzzles',
    softBg: 'bg-puzzles-soft',
    ring: 'ring-puzzles/40',
    gradient: 'from-puzzles/25 via-puzzles/5 to-transparent'
  },
  handwriting: {
    type: 'handwriting',
    label: 'Caligrafía',
    icon: PenLine,
    description: 'Fichas para repasar trazos, letras, sílabas, palabras, frases y números.',
    long: 'Pautas Montessori, doble pauta o cuadrícula, con modelo en tinta, copias punteadas que se desvanecen y espacio para escribir solo.',
    text: 'text-handwriting',
    bg: 'bg-handwriting',
    softBg: 'bg-handwriting-soft',
    ring: 'ring-handwriting/40',
    gradient: 'from-handwriting/25 via-handwriting/5 to-transparent'
  },
  coloring: {
    type: 'coloring',
    label: 'Colorear',
    icon: Palette,
    description: 'Mandalas, patrones geométricos e imágenes importadas y limpiadas.',
    long: 'Genera mandalas y patrones vectoriales, o importa tus dibujos: la app los limpia, los vectoriza y añade el reverso en blanco para imprimir a una cara.',
    text: 'text-coloring',
    bg: 'bg-coloring',
    softBg: 'bg-coloring-soft',
    ring: 'ring-coloring/40',
    gradient: 'from-coloring/25 via-coloring/5 to-transparent'
  }
}
