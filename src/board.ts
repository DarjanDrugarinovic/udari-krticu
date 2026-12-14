import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core'

// Pocetna visina gornje ploce stola (u metrima, od poda) - otprilike do pojasa.
// U VR-u se visina podesava prema visini igraca (setHeight).
export const TABLE_HEIGHT = 0.8
// Udaljenost centra stola od igraca (igrac stoji u (0, 0, 0) i gleda ka +z).
export const TABLE_DISTANCE = 0.55

const TABLE_SIZE = 0.75
// Kutija stola je visoka koliko najvisi moguci sto; deo ispod poda se ne vidi.
const TABLE_BOX_HEIGHT = 1.2
const HOLE_SPACING = 0.22
const HOLE_DIAMETER = 0.16

/**
 * Sto (zatvoreni ormaric) sa mrezom 3x3 rupa.
 * Sve sto je vezano za sto (ploca, rupe, krtice, tabla) je dete cvora `root`.
 * root stoji na visini gornje ploce, pa se ceo sto podize i spusta samo promenom root.position.y.
 * Deca koriste lokalne koordinate: y = 0 je gornja ploca stola.
 */
export class Board {
  public readonly root: TransformNode
  /** Centri rupa u lokalnim koordinatama (u odnosu na root). */
  public readonly holes: Vector3[] = []

  public constructor (scene: Scene) {
    this.root = new TransformNode('board', scene)
    this.root.position.y = TABLE_HEIGHT

    // Sto je puna kutija ispod ploce, pa su krtice "u stolu" nevidljive dok ne izadju kroz rupu.
    const table = MeshBuilder.CreateBox('table', {
      width: TABLE_SIZE, depth: TABLE_SIZE, height: TABLE_BOX_HEIGHT,
    }, scene)
    table.parent = this.root
    table.position.set(0, -TABLE_BOX_HEIGHT / 2, TABLE_DISTANCE)
    const tableMat = new StandardMaterial('tableMat', scene)
    tableMat.diffuseColor = new Color3(0.2, 0.55, 0.25)
    table.material = tableMat
    table.isPickable = false

    const holeMat = new StandardMaterial('holeMat', scene)
    holeMat.diffuseColor = new Color3(0.05, 0.03, 0.02)
    holeMat.specularColor = Color3.Black()

    for (let row = -1; row <= 1; row++) {
      for (let col = -1; col <= 1; col++) {
        const center = new Vector3(col * HOLE_SPACING, 0, TABLE_DISTANCE + row * HOLE_SPACING)
        // Rupa je samo tamni disk malo iznad ploce (da ne treperi sa plocom).
        const hole = MeshBuilder.CreateDisc(`hole-${this.holes.length}`, {
          radius: HOLE_DIAMETER / 2, tessellation: 32, sideOrientation: Mesh.DOUBLESIDE,
        }, scene)
        hole.rotation.x = Math.PI / 2 // Disk je po defaultu uspravan, polozimo ga.
        hole.parent = this.root
        hole.position.copyFrom(center)
        hole.position.y += 0.002
        hole.material = holeMat
        hole.isPickable = false
        this.holes.push(center)
      }
    }
  }

  /** Trenutna visina gornje ploce stola od poda. */
  public get height (): number {
    return this.root.position.y
  }

  public setHeight (height: number): void {
    this.root.position.y = height
  }
}
