import { Difficulty } from './difficulty'

const TOP_COUNT = 5

/** Najboljih 5 rezultata za tezinu i mesto novog rezultata u listi (-1 ako nije usao). */
export interface TopScores {
  scores: number[]
  newIndex: number
}

/**
 * Upisuje rezultat u listu najboljih 5 za izabranu tezinu.
 * Liste se cuvaju u browseru (localStorage), posebno za svaku tezinu.
 */
export function addScore (difficulty: Difficulty, score: number): TopScores {
  const scores = loadScores(difficulty)
  // Novi rezultat ide ispred jednakih starih, pa se lista sortira od najveceg.
  let newIndex = scores.findIndex(s => score >= s)
  if (newIndex === -1) newIndex = scores.length
  scores.splice(newIndex, 0, score)
  if (newIndex >= TOP_COUNT) newIndex = -1 // Nije usao medju 5 najboljih.
  const top = scores.slice(0, TOP_COUNT)
  saveScores(difficulty, top)
  return { scores: top, newIndex }
}

function key (difficulty: Difficulty): string {
  return `udari-krticu-top-${difficulty.id}`
}

// localStorage moze da baci gresku (npr. privatni rezim), zato try/catch.
function loadScores (difficulty: Difficulty): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key(difficulty)) ?? '[]')
    return Array.isArray(saved) ? saved.filter(s => typeof s === 'number') : []
  } catch {
    return []
  }
}

function saveScores (difficulty: Difficulty, scores: number[]): void {
  try {
    localStorage.setItem(key(difficulty), JSON.stringify(scores))
  } catch {
    // Nema cuvanja - nije strasno.
  }
}
