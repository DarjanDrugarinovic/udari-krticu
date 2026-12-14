/**
 * Vrste krtica:
 * - normal: obicna krtica, +1
 * - golden: zlatna, retka, krace ostaje gore, +3
 * - helmet: sa slemom, treba je udariti dva puta (prvi udarac obori slem), +2
 * - bomb: bomba umesto krtice; udarac oduzima 2 poena, a ako se pusti da ode, nista se ne desava
 */
export type MoleType = 'normal' | 'golden' | 'helmet' | 'bomb'

export const POINTS: Record<MoleType, number> = { normal: 1, golden: 3, helmet: 2, bomb: -2 }

/** Koliko dugo vrsta ostaje gore u odnosu na obicnu krticu. */
export const STAY_FACTOR: Record<MoleType, number> = { normal: 1, golden: 0.6, helmet: 1.2, bomb: 1 }

/** Mesavina vrsta: sto veci broj, to cesce ta vrsta iskace (brojevi ne moraju da daju 100). */
export type MoleMix = Record<MoleType, number>

/** Nasumicno bira vrstu krtice prema tezinama u mesavini. */
export function pickType (mix: MoleMix): MoleType {
  const types = Object.keys(mix) as MoleType[]
  const total = types.reduce((sum, type) => sum + mix[type], 0)
  let r = Math.random() * total
  for (const type of types) {
    r -= mix[type]
    if (r < 0) return type
  }
  return 'normal'
}
