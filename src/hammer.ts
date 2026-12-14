import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  WebXRInput,
  WebXRInputSource,
} from '@babylonjs/core'
import { Board, TABLE_DISTANCE } from './board'

const HANDLE_LENGTH = 0.3

// Desktop zamah: drska se okrece oko sake. Ugao je nagib drske (pozitivan = glava iznad sake).
const RAISED_ANGLE = 35 * Math.PI / 180 // Podignut cekic: glava je iznad krtica.
const STRIKE_ANGLE = -25 * Math.PI / 180 // Udarac: glava je na visini izasle krtice.
// Visine su u odnosu na gornju plocu stola (cekic je na desktopu dete stola), pa prate visinu stola.
const STRIKE_HEAD_Y = 0.09 // Centar glave pri udarcu (donja strana tik iznad stola).
const HAND_HEIGHT = STRIKE_HEAD_Y - HANDLE_LENGTH * Math.sin(STRIKE_ANGLE)
const SWING_DOWN = 0.08 // Sekunde: brzo nadole...
const SWING_UP = 0.15 // ...pa malo sporije nazad gore.

/**
 * Cekic od dva cilindra: drska i glava.
 * U VR-u postoje dva cekica, po jedan stalno zakacen za svaki kontroler (ne mora da se hvata).
 * Na desktopu se koristi samo desni cekic: prati mis iznad stola, a klik ga zamahne nadole.
 */
export class Hammer {
  /** Glava cekica - sa njom proveravamo sudar sa krticama. */
  public readonly head: Mesh
  /** Kontroler za koji je cekic zakacen (null van VR-a). */
  public controller: WebXRInputSource | null = null

  private readonly root: TransformNode
  private readonly target = new Vector3(0, 0, TABLE_DISTANCE) // Tacka na stolu ispod misa (lokalno).
  private swingTime = -1 // Vreme od pocetka zamaha; -1 = nema zamaha.

  /** hand: za koju ruku je cekic ('left' ili 'right'). */
  public constructor (scene: Scene, private readonly board: Board, private readonly hand: 'left' | 'right') {
    this.root = new TransformNode(`hammer-${hand}`, scene)

    // Drska ide "napred" iz sake, duz +z ose kontrolera.
    const handle = MeshBuilder.CreateCylinder(`hammer-handle-${hand}`, { height: HANDLE_LENGTH, diameter: 0.025 }, scene)
    handle.rotation.x = Math.PI / 2 // Cilindar je po defaultu uspravan (osa y), okrecemo ga na z.
    handle.position.z = HANDLE_LENGTH / 2
    handle.material = colorMat(scene, 'handleMat', new Color3(0.55, 0.35, 0.2))
    handle.parent = this.root

    // Glava je poprecno na kraju drske; njene ravne strane udaraju.
    this.head = MeshBuilder.CreateCylinder(`hammer-head-${hand}`, { height: 0.16, diameter: 0.07 }, scene)
    this.head.position.z = HANDLE_LENGTH
    this.head.material = colorMat(scene, 'headMat', new Color3(0.6, 0.6, 0.65))
    this.head.parent = this.root

    // Cekic ne sme da "upija" zrak pokazivaca (inace dugme Ponovo ne bi radilo).
    handle.isPickable = false
    this.head.isPickable = false

    this.putOnTable()
  }

  /** Kada se u VR-u pojavi kontroler za ovu ruku, cekic postaje njegovo dete i prati ga. */
  public followController (input: WebXRInput): void {
    input.onControllerAddedObservable.add(controller => {
      if (controller.inputSource.handedness !== this.hand) return
      this.controller = controller
      this.root.setEnabled(true)
      // grip = polozaj sake; neki uredjaji ga nemaju, onda koristimo pointer.
      this.root.parent = controller.grip ?? controller.pointer
      this.root.position.setAll(0)
      this.root.rotation.setAll(0)
    })
    input.onControllerRemovedObservable.add(controller => {
      if (controller !== this.controller) return
      this.controller = null
      this.putOnTable()
    })
  }

  /** Da li cekic moze da udara (levi postoji samo dok je levi kontroler povezan). */
  public get isActive (): boolean {
    return this.root.isEnabled()
  }

  /**
   * Desktop: cekic prati tacku na stolu na koju pokazuje mis.
   * Saka (pocetak drske) je malo ispred igraca, a cekic se okrece oko nje kao pravi zamah.
   */
  public aimAt (target: Vector3): void {
    if (this.controller) return
    // Sto se pomera samo po y, pa su x i z isti u svetu i u odnosu na sto.
    this.target.set(target.x, 0, target.z)
  }

  /** Desktop: zamah nadole i nazad. Novi zamah ne pocinje dok traje prethodni. */
  public swing (): void {
    if (this.controller || this.swingTime >= 0) return
    this.swingTime = 0
  }

  /** Poziva se svakog frejma; pomera cekic samo na desktopu (u VR-u ga pomera kontroler). */
  public updateDesktop (dt: number): void {
    if (this.controller) return

    // Ugao drske: gore (cekic podignut) ili dole (glava udara u visinu krtice).
    let angle = RAISED_ANGLE
    if (this.swingTime >= 0) {
      this.swingTime += dt
      const t = this.swingTime
      if (t < SWING_DOWN) angle = lerp(RAISED_ANGLE, STRIKE_ANGLE, t / SWING_DOWN)
      else if (t < SWING_DOWN + SWING_UP) angle = lerp(STRIKE_ANGLE, RAISED_ANGLE, (t - SWING_DOWN) / SWING_UP)
      else this.swingTime = -1
    }

    // Saka stoji iza i iznad ciljane tacke; drska je duga HANDLE_LENGTH. Koordinate su u odnosu na sto.
    this.root.position.set(this.target.x, HAND_HEIGHT, this.target.z - HANDLE_LENGTH * Math.cos(STRIKE_ANGLE))
    // Rotacija oko x ose: pozitivan ugao spusta drsku (osa +z ide nadole).
    this.root.rotation.set(-angle, 0, 0)
  }

  /** Kratka vibracija kontrolera. Ako uredjaj to ne podrzava, nista se ne desi. */
  public vibrate (): void {
    try {
      this.controller?.motionController?.pulse(0.8, 80).catch(() => {})
    } catch {
      // Haptika nije podrzana - ignorisemo.
    }
  }

  private putOnTable (): void {
    // Levi cekic postoji samo u VR-u (dok je levi kontroler tu), inace se ne vidi.
    this.root.setEnabled(this.hand === 'right')
    // Cekic stoji uspravno na glavi, na desnoj ivici stola (izmedju rupa i ivice).
    // Dete je stola, pa se sa njim podize i spusta.
    this.root.parent = this.board.root
    this.root.rotation = new Vector3(Math.PI / 2, 0, 0) // Drska sada ide nadole, glava lezi.
    this.root.position = new Vector3(0.33, 0.035 + HANDLE_LENGTH, TABLE_DISTANCE - 0.15)
  }
}

function colorMat (scene: Scene, name: string, color: Color3): StandardMaterial {
  // Oba cekica koriste iste materijale.
  const existing = scene.getMaterialByName(name) as StandardMaterial | null
  if (existing) return existing
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = color
  return mat
}

function lerp (from: number, to: number, t: number): number {
  return from + (to - from) * t
}
