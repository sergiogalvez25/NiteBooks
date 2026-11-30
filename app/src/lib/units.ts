import { ptToIn, ptToMm, mmToPt, inToPt } from './kdpSpecs'
import type { Units } from '../shared/settings'

export function fromPt(pt: number, units: Units): number {
  return units === 'mm' ? ptToMm(pt) : ptToIn(pt)
}

export function toPt(v: number, units: Units): number {
  return units === 'mm' ? mmToPt(v) : inToPt(v)
}

export function formatLength(pt: number, units: Units, digits?: number): string {
  const v = fromPt(pt, units)
  const d = digits ?? (units === 'mm' ? 1 : 3)
  return `${v.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: 0 })} ${units === 'mm' ? 'mm' : 'in'}`
}

export function unitStep(units: Units): number {
  return units === 'mm' ? 0.5 : 0.0625
}
