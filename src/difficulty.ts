import { MoleMix } from './moleTypes'

// Tezina se menja i tokom runde: vrednost za pocetak (t = 0) i za kraj runde (t = 1).
export interface Range {
  start: number
  end: number
}

export interface Difficulty {
  id: 'easy' | 'medium' | 'hard'
  label: string // Tekst na dugmetu.
  color: string // Boja dugmeta.
  spawnEvery: Range // Na koliko sekundi iskoci nova krtica.
  stayUp: Range // Koliko sekundi krtica ostaje gore.
  mix: MoleMix // Koliko cesto iskace koja vrsta krtice.
}

export const DIFFICULTIES: Difficulty[] = [
  {
    id: 'easy',
    label: 'Lako',
    color: '#27ae60',
    spawnEvery: { start: 1.4, end: 0.7 },
    stayUp: { start: 1.9, end: 1.0 },
    mix: { normal: 80, golden: 8, helmet: 8, bomb: 4 },
  },
  {
    id: 'medium',
    label: 'Srednje',
    color: '#e67e22',
    spawnEvery: { start: 1.1, end: 0.45 },
    stayUp: { start: 1.5, end: 0.7 },
    mix: { normal: 62, golden: 10, helmet: 16, bomb: 12 },
  },
  {
    id: 'hard',
    label: 'Teško',
    color: '#c0392b',
    spawnEvery: { start: 0.8, end: 0.3 },
    stayUp: { start: 1.1, end: 0.5 },
    mix: { normal: 48, golden: 10, helmet: 22, bomb: 20 },
  },
]
