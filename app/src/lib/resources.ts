import { useCallback, useEffect, useState } from 'react'
import type { TextResourceKind } from '@/shared/api'

export interface TextResourceInfo {
  id: string
  name: string
  count: number
}

/** Lines of a text resource without comments/empties. */
export function parseLines(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
}

export interface ClueEntry {
  word: string
  clue: string
  /** Pages of the library that already use the word (anti-repetition hint for generators). */
  uses?: number
}

export function parseClues(content: string): ClueEntry[] {
  return parseLines(content)
    .map((l) => {
      const i = l.indexOf(';')
      return i < 0 ? null : { word: l.slice(0, i).trim(), clue: l.slice(i + 1).trim() }
    })
    .filter((x): x is ClueEntry => !!x && !!x.word && !!x.clue)
}

const cache = new Map<string, string>()

export async function readTextResource(kind: TextResourceKind, id: string): Promise<string> {
  const key = `${kind}/${id}`
  if (cache.has(key)) return cache.get(key)!
  const t = await window.api.resources.readText(kind, id)
  cache.set(key, t)
  return t
}

export function invalidateTextResource(kind: TextResourceKind, id?: string) {
  if (!id) {
    for (const k of [...cache.keys()]) if (k.startsWith(`${kind}/`)) cache.delete(k)
  } else cache.delete(`${kind}/${id}`)
}

export async function loadWordlist(id: string): Promise<string[]> {
  return parseLines(await readTextResource('wordlists', id))
}

export async function loadClues(id: string): Promise<ClueEntry[]> {
  return parseClues(await readTextResource('clues', id))
}

const listCache: Partial<Record<TextResourceKind, TextResourceInfo[]>> = {}

export async function listTextResources(kind: TextResourceKind, fresh = false): Promise<TextResourceInfo[]> {
  if (!fresh && listCache[kind]) return listCache[kind]!
  const l = await window.api.resources.listText(kind)
  listCache[kind] = l
  return l
}

export function useTextResources(kind: TextResourceKind) {
  const [items, setItems] = useState<TextResourceInfo[]>(listCache[kind] ?? [])
  const refresh = useCallback(async () => setItems(await listTextResources(kind, true)), [kind])
  useEffect(() => {
    void listTextResources(kind).then(setItems)
  }, [kind])
  return { items, refresh }
}
