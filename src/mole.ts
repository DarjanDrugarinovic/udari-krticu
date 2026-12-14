import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core'
import { MoleType } from './moleTypes'

// Visina cvora "lift" u odnosu na rupu: gore (vidi se) i dole (skriven u stolu).
const UP_Y = 0.07
const DOWN_Y = -0.12
// Brzina izlaska i povlacenja (metara u sekundi).
const MOVE_SPEED = 0.8
// Posle obaranja slema krtica se kratko ne moze pogoditi (da isti zamah ne broji dva udarca).
const HELMET_COOLDOWN = 0.3
// Koliko dugo je pogodjena krtica "osamucena" (spljostena, sa zvezdicama) pre nego sto ode dole.
const DAZED_SECONDS = 0.45

const BROWN = new Color3(0.45, 0.28, 0.15)
const GOLD = new Color3(1, 0.78, 0.1)

/**
 * Jedna rupa sa krticom. Sve vrste su napravljene od prostih oblika:
 * - krtica: braon kapsula za telo, beli i crni sferni ocni, roze nos (zlatna ima zlatni materijal)
 * - slem: siva polusfera sa obodom na glavi krtice
 * - bomba: crna sfera sa fitiljem i iskrom (umesto krtice)
 */
export class Mole {
  /** Cvor krtice u rupi (za njega su zakaceni i prostorni zvuci te rupe). */
  public readonly root: TransformNode
  /** Vrsta krtice koja je trenutno u rupi. */
  public type: MoleType = 'normal'

  private readonly lift: TransformNode // Pomera se gore-dole i nosi telo i bombu.
  private readonly body: Mesh
  private readonly bodyMat: StandardMaterial
  private readonly helmet: Mesh
  private readonly bomb: Mesh
  private readonly stars: TransformNode // Zvezdice koje kruze iznad osamucene krtice.
  private wantsUp = false // Da li krtica treba da bude gore.
  private timeLeftUp = 0 // Koliko jos sekundi ostaje gore.
  private cooldown = 0 // Koliko jos sekundi ne moze da se pogodi.
  private dazedTime = 0 // Koliko jos sekundi je osamucena (0 = nije).

  public constructor (scene: Scene, parent: TransformNode, holeCenter: Vector3, public readonly index: number) {
    // Svi delovi krtice su deca "root" cvora, a root je dete stola (pa prati visinu stola).
    this.root = new TransformNode(`mole-${index}`, scene)
    this.root.parent = parent
    this.root.position.copyFrom(holeCenter)
    this.lift = new TransformNode(`mole-lift-${index}`, scene)
    this.lift.parent = this.root

    this.bodyMat = new StandardMaterial(`moleMat-${index}`, scene)
    this.body = MeshBuilder.CreateCapsule(`mole-body-${index}`, { height: 0.16, radius: 0.055 }, scene)
    this.body.material = this.bodyMat
    this.body.parent = this.lift
    this.addFace(scene)

    // Slem: gornja polovina sfere (slice 0.5) i tanak obod.
    this.helmet = MeshBuilder.CreateSphere(`mole-helmet-${index}`, {
      diameter: 0.13, slice: 0.5, sideOrientation: Mesh.DOUBLESIDE,
    }, scene)
    this.helmet.material = colorMat(scene, 'helmetMat', new Color3(0.55, 0.57, 0.6))
    this.helmet.parent = this.body
    this.helmet.position.y = 0.045
    const brim = MeshBuilder.CreateCylinder(`mole-brim-${index}`, { diameter: 0.15, height: 0.008 }, scene)
    brim.material = this.helmet.material
    brim.parent = this.helmet

    // Bomba: crna sfera, fitilj (tanak cilindar) i iskra koja svetli.
    this.bomb = MeshBuilder.CreateSphere(`mole-bomb-${index}`, { diameter: 0.11 }, scene)
    this.bomb.material = colorMat(scene, 'bombMat', new Color3(0.05, 0.05, 0.05))
    this.bomb.parent = this.lift
    this.bomb.position.y = -0.02
    const fuse = MeshBuilder.CreateCylinder(`mole-fuse-${index}`, { diameter: 0.008, height: 0.04 }, scene)
    fuse.material = colorMat(scene, 'fuseMat', new Color3(0.8, 0.7, 0.5))
    fuse.parent = this.bomb
    fuse.position.set(0.01, 0.07, 0)
    fuse.rotation.z = -0.3
    const spark = MeshBuilder.CreateSphere(`mole-spark-${index}`, { diameter: 0.018 }, scene)
    const sparkMat = colorMat(scene, 'sparkMat', new Color3(1, 0.6, 0))
    sparkMat.emissiveColor = new Color3(1, 0.5, 0) // Svetli i bez svetla.
    spark.material = sparkMat
    spark.parent = fuse
    spark.position.y = 0.022

    // Zvezdice: tri mala zuta oktaedra u krugu iznad glave.
    this.stars = new TransformNode(`mole-stars-${index}`, scene)
    this.stars.parent = this.lift
    this.stars.position.y = 0.11
    const starMat = colorMat(scene, 'starMat', new Color3(1, 0.9, 0.2))
    starMat.emissiveColor = new Color3(0.8, 0.7, 0)
    for (let i = 0; i < 3; i++) {
      const star = MeshBuilder.CreatePolyhedron(`mole-star-${index}`, { type: 1, size: 0.012 }, scene)
      star.material = starMat
      star.parent = this.stars
      const angle = i * 2 * Math.PI / 3
      star.position.set(Math.cos(angle) * 0.06, 0, Math.sin(angle) * 0.06)
    }
    this.stars.setEnabled(false)

    for (const mesh of this.root.getChildMeshes()) mesh.isPickable = false // Zrak kontrolera ide do table.

    this.lift.position.y = DOWN_Y
    this.root.setEnabled(false) // Skrivena krtica se ne crta i ne moze se pogoditi.
  }

  /** Mesh sa kojim se proverava udarac cekica: telo krtice ili bomba. */
  public get hitMesh (): Mesh {
    return this.type === 'bomb' ? this.bomb : this.body
  }

  /** Krtica je "slobodna" ako je skroz dole, pa moze ponovo da iskoci. */
  public get isDown (): boolean {
    return !this.wantsUp && this.lift.position.y <= DOWN_Y
  }

  /** Moze se pogoditi samo dok je gore (ili izlazi), a ne dok se povlaci ili je osamucena. */
  public get isHittable (): boolean {
    return this.wantsUp && this.dazedTime <= 0 && this.cooldown <= 0 && this.lift.position.y > DOWN_Y + 0.08
  }

  /** Tacka udarca (za efekat cestica): vrh krtice ili bombe, u koordinatama sveta. */
  public get hitPoint (): Vector3 {
    return this.hitMesh.getAbsolutePosition().add(new Vector3(0, 0.06, 0))
  }

  public popUp (type: MoleType, stayUpSeconds: number): void {
    this.type = type
    this.wantsUp = true
    this.timeLeftUp = stayUpSeconds
    this.cooldown = 0
    // Ukljucimo samo delove koji pripadaju ovoj vrsti.
    this.body.setEnabled(type !== 'bomb')
    this.bomb.setEnabled(type === 'bomb')
    this.helmet.setEnabled(type === 'helmet')
    this.bodyMat.diffuseColor = type === 'golden' ? GOLD : BROWN
    this.bodyMat.emissiveColor = type === 'golden' ? new Color3(0.3, 0.2, 0) : Color3.Black()
    this.root.setEnabled(true)
  }

  /**
   * Udarac. Vraca true ako je krtica "gotova" (racunaju se poeni),
   * a false ako je udarac samo oborio slem.
   */
  public hit (): boolean {
    if (this.type === 'helmet' && this.helmet.isEnabled()) {
      this.helmet.setEnabled(false)
      this.cooldown = HELMET_COOLDOWN
      return false
    }
    if (this.type === 'bomb') {
      // Bomba "eksplodira": odmah nestaje.
      this.reset()
      return true
    }
    // Pogodjena krtica pocrveni i kratko je osamucena, pa tek onda ode dole (vidi updateDazed).
    this.bodyMat.emissiveColor = new Color3(0.6, 0, 0)
    this.dazedTime = DAZED_SECONDS
    this.stars.setEnabled(true)
    return true
  }

  /** Skloni krticu odmah (na kraju runde). */
  public reset (): void {
    this.endDazed()
    this.wantsUp = false
    this.lift.position.y = DOWN_Y
    this.root.setEnabled(false)
  }

  /**
   * Poziva se svaki frejm; dt je vreme od proslog frejma u sekundama.
   * Vraca true ako je krticu bas sada isteklo vreme, a niko je nije pogodio.
   */
  public update (dt: number): boolean {
    if (this.dazedTime > 0) {
      this.updateDazed(dt)
      return false
    }
    let escaped = false
    this.cooldown -= dt
    if (this.wantsUp) {
      this.timeLeftUp -= dt
      if (this.timeLeftUp <= 0) { // Isteklo vreme - bezi dole.
        this.wantsUp = false
        escaped = true
      }
    }
    const target = this.wantsUp ? UP_Y : DOWN_Y
    const y = this.lift.position.y
    const step = MOVE_SPEED * dt
    // Pomeramo se ka cilju, ali ne preko njega.
    this.lift.position.y = y < target ? Math.min(y + step, target) : Math.max(y - step, target)
    if (this.isDown) this.root.setEnabled(false)
    return escaped
  }

  /** Osamucena krtica: brzo se spljosti, zvezdice joj kruze iznad glave, pa krene dole. */
  private updateDazed (dt: number): void {
    this.dazedTime -= dt
    const t = 1 - this.dazedTime / DAZED_SECONDS // Od 0 do 1.
    const squash = Math.min(1, t * 5) // Brzo se spljosti, pa tako ostane.
    this.body.scaling.set(1 + 0.25 * squash, 1 - 0.4 * squash, 1 + 0.25 * squash)
    this.stars.rotation.y += 8 * dt
    if (this.dazedTime <= 0) {
      this.endDazed()
      this.wantsUp = false
    }
  }

  private endDazed (): void {
    this.dazedTime = 0
    this.body.scaling.setAll(1)
    this.stars.setEnabled(false)
  }

  /** Oci i nos su na prednjoj strani tela (-z), okrenuti ka igracu. */
  private addFace (scene: Scene): void {
    const white = colorMat(scene, 'eyeWhite', Color3.White())
    const black = colorMat(scene, 'eyeBlack', Color3.Black())
    const pink = colorMat(scene, 'nose', new Color3(1, 0.5, 0.6))
    for (const side of [-1, 1]) {
      const eye = MeshBuilder.CreateSphere(`mole-eye-${this.index}`, { diameter: 0.025 }, scene)
      eye.material = white
      eye.parent = this.body
      eye.position.set(side * 0.022, 0.035, -0.048)
      const pupil = MeshBuilder.CreateSphere(`mole-pupil-${this.index}`, { diameter: 0.012 }, scene)
      pupil.material = black
      pupil.parent = eye
      pupil.position.z = -0.009
    }
    const nose = MeshBuilder.CreateSphere(`mole-nose-${this.index}`, { diameter: 0.022 }, scene)
    nose.material = pink
    nose.parent = this.body
    nose.position.set(0, 0.01, -0.055)
  }
}

function colorMat (scene: Scene, name: string, color: Color3): StandardMaterial {
  // Isti materijal koristi vise krtica, zato ga trazimo po imenu pre pravljenja novog.
  const existing = scene.getMaterialByName(name) as StandardMaterial | null
  if (existing) return existing
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = color
  return mat
}
