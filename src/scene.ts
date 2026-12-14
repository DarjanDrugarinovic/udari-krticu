import {
  Color3,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Matrix,
  MeshBuilder,
  PointerEventTypes,
  Scene,
  StandardMaterial,
  UniversalCamera,
  Vector3,
  WebXRState,
} from '@babylonjs/core'
import { Sounds } from './audio'
import { Board, TABLE_DISTANCE, TABLE_HEIGHT } from './board'
import { Effects } from './effects'
import { createFloor, createSky } from './environment'
import { Game } from './game'
import { Hammer } from './hammer'
import { Mole } from './mole'
import { Panel } from './panel'

/**
 * Pravi celu scenu: okruzenje (nebo, pod, svetlo, kamera), WebXR,
 * sto sa krticama, cekic, tablu sa rezultatom i samu igru.
 */
export async function createScene (engine: Engine, canvas: HTMLCanvasElement): Promise<Scene> {
  const scene = new Scene(engine)

  // Kamera za desktop: stoji iza stola i gleda u njega. U VR-u je zamenjuje glava igraca.
  const camera = new UniversalCamera('camera', new Vector3(0, 1.65, -0.75), scene)
  camera.setTarget(new Vector3(0, 0.95, TABLE_DISTANCE + 0.25))
  camera.minZ = 0.05 // Da se bliski objekti (cekic) ne odseku.
  camera.speed = 0.05
  camera.attachControl(canvas, true)
  // Mis sluzi za cekic, pa ne okrece kameru (strelice i WASD i dalje pomeraju kameru).
  camera.inputs.removeByType('FreeCameraMouseInput')

  new HemisphericLight('light', new Vector3(0, 1, 0), scene).intensity = 0.8
  new DirectionalLight('sun', new Vector3(-0.3, -1, 0.5), scene).intensity = 0.5

  // Nebo i pod su nacrtani u kodu (environment.ts), bez slika.
  createSky(scene)
  const ground = createFloor(scene)

  // Igra
  const board = new Board(scene)
  const moles = board.holes.map((hole, i) => new Mole(scene, board.root, hole, i))
  // Dva cekica: desni (u VR-u desna ruka, na desktopu mis) i levi (samo u VR-u).
  const hammer = new Hammer(scene, board, 'right')
  const leftHammer = new Hammer(scene, board, 'left')
  // Prostorni zvuci; ako ne uspeju, igra radi bez zvuka.
  const sounds = new Sounds()
  await sounds.load(scene, moles.map(mole => mole.root))
  // Tabla je dete stola: centar joj je 0,45 m iznad ploce, iza stola.
  const panel = new Panel(scene, board.root, new Vector3(0, 0.45, TABLE_DISTANCE + 0.6), {
    onDifficulty: difficulty => game.start(difficulty),
    onAgain: () => game.start(game.difficulty),
    onMenu: () => panel.showMenu(),
    onCalibrate: () => calibrateTable(),
  })
  const game = new Game(scene, moles, [hammer, leftHammer], panel, sounds, new Effects(scene))

  // WebXR: dugme "uđi u VR" u donjem desnom uglu. Igrac ostaje na mestu (bez teleporta).
  const xr = await scene.createDefaultXRExperienceAsync({
    floorMeshes: [ground],
    disableTeleportation: true,
  })
  // Ako browser nema WebXR (npr. http umesto https), baseExperience ne postoji,
  // a scena i dalje radi na desktopu.
  const xrSupported = xr.baseExperience != null
  if (xrSupported) {
    hammer.followController(xr.input)
    leftHammer.followController(xr.input)
  }

  // Visina stola u VR-u: oko 0,6 visine ociju od poda, ali izmedju 0,6 m i 1,1 m.
  // U referentnom prostoru "local-floor" y kamere je visina ociju iznad poda.
  function calibrateTable (): void {
    if (!inXR()) return
    const eyeHeight = xr.baseExperience.camera.position.y
    if (eyeHeight < 0.5) return // Polozaj glave jos nije poznat.
    board.setHeight(clamp(0.6 * eyeHeight, 0.6, 1.1))
  }
  if (xrSupported) {
    xr.baseExperience.onStateChangedObservable.add(state => {
      panel.setVrMode(state === WebXRState.IN_XR)
      // Odmah po ulasku polozaj glave jos nije stabilan, zato malo sacekamo.
      if (state === WebXRState.IN_XR) setTimeout(calibrateTable, 1000)
      // Van VR-a sto se vraca na pocetnu visinu (desktop kamera je na fiksnoj visini).
      if (state === WebXRState.NOT_IN_XR) board.setHeight(TABLE_HEIGHT)
    })
  }

  // Desktop (van VR-a): cekic prati mis iznad stola, a klik ga zamahne nadole.
  // Pogodak se racuna u Game.update, kada glava cekica stvarno dodirne krticu, isto kao u VR-u.
  const inXR = (): boolean => xrSupported && xr.baseExperience.state === WebXRState.IN_XR
  // Zuti prsten oko rupe koju cekic trenutno cilja (samo na desktopu).
  const aimRing = MeshBuilder.CreateTorus('aim-ring', { diameter: 0.18, thickness: 0.012, tessellation: 32 }, scene)
  const aimMat = new StandardMaterial('aimMat', scene)
  aimMat.emissiveColor = new Color3(1, 0.85, 0.1)
  aimMat.disableLighting = true
  aimRing.material = aimMat
  aimRing.parent = board.root
  aimRing.isPickable = false
  aimRing.isVisible = false
  scene.onPointerObservable.add(event => {
    if (inXR()) return
    if (event.type === PointerEventTypes.POINTERMOVE || event.type === PointerEventTypes.POINTERDOWN) {
      const point = pointOnTable(scene, camera, board.height)
      if (point) {
        // Pomoc pri ciljanju: cekic uvek gadja rupu najblizu misu, pa ne mora precizno.
        const hole = nearestHole(board.holes, point)
        hammer.aimAt(new Vector3(hole.x, point.y, hole.z))
        aimRing.position.set(hole.x, 0.006, hole.z)
        aimRing.isVisible = true
      }
    }
    if (event.type === PointerEventTypes.POINTERDOWN && event.event.button === 0) hammer.swing()
  })
  scene.onBeforeRenderObservable.add(() => {
    if (inXR()) aimRing.isVisible = false
    else hammer.updateDesktop(engine.getDeltaTime() / 1000)
  })

  return scene
}

/**
 * Tacka na stolu na koju pokazuje mis: zrak iz kamere kroz mis preseca se sa
 * vodoravnom ravni na visini izasle krtice. Tacka se drzi u granicama mreze rupa.
 */
function pointOnTable (scene: Scene, camera: UniversalCamera, tableHeight: number): Vector3 | null {
  const ray = scene.createPickingRay(scene.pointerX, scene.pointerY, Matrix.Identity(), camera)
  const planeY = tableHeight + 0.07
  if (Math.abs(ray.direction.y) < 1e-4) return null
  const distance = (planeY - ray.origin.y) / ray.direction.y
  if (distance <= 0) return null
  const point = ray.origin.add(ray.direction.scale(distance))
  point.x = clamp(point.x, -0.3, 0.3)
  point.z = clamp(point.z, TABLE_DISTANCE - 0.3, TABLE_DISTANCE + 0.3)
  return point
}

/** Rupa (centar na stolu) najbliza datoj tacki, gledano odozgo (x i z). */
function nearestHole (holes: Vector3[], point: Vector3): Vector3 {
  let best = holes[0]
  let bestDistance = Infinity
  for (const hole of holes) {
    const distance = (hole.x - point.x) ** 2 + (hole.z - point.z) ** 2
    if (distance < bestDistance) {
      best = hole
      bestDistance = distance
    }
  }
  return best
}

function clamp (value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
