import { Scene } from '@babylonjs/core'
import { Sounds } from './audio'
import { DIFFICULTIES, Difficulty } from './difficulty'
import { Effects } from './effects'
import { Hammer } from './hammer'
import { Mole } from './mole'
import { pickType, POINTS, STAY_FACTOR } from './moleTypes'
import { Panel } from './panel'
import { addScore } from './scores'

const ROUND_SECONDS = 60
// Kombo: od 5 dobrih udaraca zaredom poeni se mnoze sa 2, od 10 zaredom sa 3.
const COMBO_X2 = 5
const COMBO_X3 = 10

/**
 * Pravila igre: tajmer, iskakanje krtica, provera udarca, kombo i rezultat.
 */
export class Game {
  /** Izabrana tezina (dugme Ponovo igra ponovo istu). */
  public difficulty: Difficulty = DIFFICULTIES[0]
  private playing = false
  private score = 0
  private timeLeft = 0
  private nextSpawnIn = 0
  private streak = 0 // Broj dobrih udaraca zaredom (za kombo).

  public constructor (
    private readonly scene: Scene,
    private readonly moles: Mole[],
    private readonly hammers: Hammer[],
    private readonly panel: Panel,
    private readonly sounds: Sounds,
    private readonly effects: Effects,
  ) {
    // update se poziva pre crtanja svakog frejma.
    scene.onBeforeRenderObservable.add(() => this.update())
  }

  public start (difficulty: Difficulty): void {
    this.difficulty = difficulty
    this.score = 0
    this.streak = 0
    this.timeLeft = ROUND_SECONDS
    this.nextSpawnIn = 0.5
    this.playing = true
    this.sounds.musicStart()
    this.panel.showPlaying(this.score, this.timeLeft, this.multiplier)
  }

  /** Mnozilac poena prema broju dobrih udaraca zaredom. */
  private get multiplier (): number {
    if (this.streak >= COMBO_X3) return 3
    if (this.streak >= COMBO_X2) return 2
    return 1
  }

  /** Glava cekica je udarila krticu (ili bombu). Vibrira samo ruka koja je udarila. */
  private hitMole (mole: Mole, hammer: Hammer): void {
    hammer.vibrate()
    const point = mole.hitPoint // Pre hit(), jer pogodjena bomba odmah nestaje.
    const done = mole.hit()
    this.effects.burst(point, mole.type === 'bomb')
    if (!done) { // Samo je oboren slem; treba jos jedan udarac.
      this.sounds.hit(mole.index)
      return
    }
    if (mole.type === 'bomb') {
      this.score = Math.max(0, this.score + POINTS.bomb) // Rezultat ne ide ispod nule.
      this.streak = 0 // Bomba prekida kombo.
      this.sounds.boom(mole.index)
      this.effects.flash()
      return
    }
    const before = this.multiplier
    this.streak++
    this.score += POINTS[mole.type] * this.multiplier
    if (this.multiplier > before) this.panel.showComboPopup(this.multiplier) // Npr. "x2!"
    this.sounds.hit(mole.index)
  }

  private update (): void {
    const dt = this.scene.getEngine().getDeltaTime() / 1000
    for (const mole of this.moles) {
      const escaped = mole.update(dt)
      // Krtica je otisla nepogodjena: kombo se prekida (za bombu to je dobro, pa ne).
      if (escaped && mole.type !== 'bomb') this.streak = 0
    }
    if (!this.playing) return

    this.timeLeft -= dt
    if (this.timeLeft <= 0) {
      this.end()
      return
    }

    // Napredak runde od 0 do 1; sa njim krtice iskacu cesce i krace ostaju gore.
    const t = 1 - this.timeLeft / ROUND_SECONDS
    const { spawnEvery, stayUp } = this.difficulty
    this.nextSpawnIn -= dt
    if (this.nextSpawnIn <= 0) {
      this.spawnMole(lerp(stayUp.start, stayUp.end, t))
      this.nextSpawnIn = lerp(spawnEvery.start, spawnEvery.end, t)
    }

    // Provera udarca: da li se glava nekog cekica preklapa sa telom krtice (ili bombom).
    // intersectsMesh poredi granicne kutije (bounding box) dva mesha u svetu.
    for (const mole of this.moles) {
      for (const hammer of this.hammers) {
        if (hammer.isActive && mole.isHittable && hammer.head.intersectsMesh(mole.hitMesh, false)) {
          this.hitMole(mole, hammer)
        }
      }
    }

    this.panel.showPlaying(this.score, this.timeLeft, this.multiplier)
  }

  private spawnMole (stayUpSeconds: number): void {
    const free = this.moles.filter(mole => mole.isDown)
    if (free.length === 0) return
    const mole = free[Math.floor(Math.random() * free.length)]
    const type = pickType(this.difficulty.mix)
    mole.popUp(type, stayUpSeconds * STAY_FACTOR[type])
    this.sounds.pop(mole.index) // Zvuk dolazi iz te rupe.
  }

  private end (): void {
    this.playing = false
    for (const mole of this.moles) mole.reset()
    const top = addScore(this.difficulty, this.score)
    this.sounds.roundEnd()
    this.panel.showEnd(this.score, this.difficulty, top)
  }
}

function lerp (from: number, to: number, t: number): number {
  return from + (to - from) * t
}
