import {
  Color3,
  Color4,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core'

const FLASH_SECONDS = 0.35

/**
 * Vizuelni efekti udarca.
 * Prasak cestica (ParticleSystem) na mestu udarca: zuto-narandzaste iskre za krticu,
 * tamnocrveni dim za bombu. Tekstura cestice (meki krug) se crta u kodu, bez slike.
 * Crveni blesak (pogodjena bomba): providna crvena sfera oko kamere koja brzo izbledi.
 * Radi i u VR-u, jer je sfera dete aktivne kamere (u VR-u je to glava igraca).
 */
export class Effects {
  private readonly flashSphere: Mesh
  private readonly flashMat: StandardMaterial
  private flashTime = 0 // Koliko jos traje blesak.
  private readonly sparks: ParticleSystem
  private readonly smoke: ParticleSystem

  public constructor (private readonly scene: Scene) {
    const texture = softCircleTexture(scene)
    this.sparks = burstSystem(scene, texture, new Color4(1, 0.95, 0.4, 1), new Color4(1, 0.55, 0.1, 1), 0.012, 0.03)
    this.sparks.blendMode = ParticleSystem.BLENDMODE_ADD // Iskre se sabiraju sa pozadinom, pa svetle.
    this.smoke = burstSystem(scene, texture, new Color4(0.9, 0.1, 0.05, 1), new Color4(0.1, 0.1, 0.1, 1), 0.03, 0.07)
    this.smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD // Tamne cestice moraju da prekriju pozadinu.

    this.flashSphere = MeshBuilder.CreateSphere('flash', { diameter: 0.4 }, scene)
    this.flashMat = new StandardMaterial('flashMat', scene)
    this.flashMat.emissiveColor = new Color3(1, 0, 0)
    this.flashMat.disableLighting = true
    this.flashMat.backFaceCulling = false // Vidimo je iznutra.
    this.flashSphere.material = this.flashMat
    this.flashSphere.isPickable = false
    this.flashSphere.setEnabled(false)

    scene.onBeforeRenderObservable.add(() => this.update(scene.getEngine().getDeltaTime() / 1000))
  }

  /** Kratak prasak cestica u tacki udarca; bomba ima tamni (crveno-crni) prasak. */
  public burst (position: Vector3, bomb: boolean): void {
    const system = bomb ? this.smoke : this.sparks
    system.emitter = position.clone()
    system.manualEmitCount = bomb ? 60 : 40 // Toliko cestica izleti odjednom.
  }

  /** Crveni blesak preko celog pogleda. */
  public flash (): void {
    this.flashSphere.parent = this.scene.activeCamera
    this.flashSphere.position.setAll(0)
    this.flashSphere.setEnabled(true)
    this.flashTime = FLASH_SECONDS
  }

  private update (dt: number): void {
    if (this.flashTime <= 0) return
    this.flashTime -= dt
    this.flashMat.alpha = 0.5 * Math.max(0, this.flashTime / FLASH_SECONDS)
    if (this.flashTime <= 0) this.flashSphere.setEnabled(false)
  }
}

/** Tekstura cestice: beli krug koji ka ivici postaje providan (crta se na canvas-u). */
function softCircleTexture (scene: Scene): DynamicTexture {
  const size = 64
  const texture = new DynamicTexture('particleTexture', size, scene, false)
  const ctx = texture.getContext()
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  texture.hasAlpha = true
  texture.update()
  return texture
}

/**
 * Sistem cestica za prasak. Stalno je pokrenut, ali ne emituje nista dok mu
 * burst() ne zada manualEmitCount (broj cestica koje treba odjednom da izbaci).
 */
function burstSystem (scene: Scene, texture: DynamicTexture, color1: Color4, color2: Color4, minSize: number, maxSize: number): ParticleSystem {
  const system = new ParticleSystem('burst', 200, scene)
  system.particleTexture = texture
  system.emitter = Vector3.Zero()
  system.manualEmitCount = 0
  system.color1 = color1
  system.color2 = color2
  system.colorDead = new Color4(0, 0, 0, 0) // Cestica na kraju zivota nestane.
  system.minSize = minSize
  system.maxSize = maxSize
  system.minLifeTime = 0.25
  system.maxLifeTime = 0.5
  // Sve cestice krecu iz jedne tacke i lete na sve strane, uglavnom navise.
  system.createPointEmitter(new Vector3(-0.6, 0.8, -0.6), new Vector3(0.6, 1.6, 0.6))
  system.minEmitPower = 0.2
  system.maxEmitPower = 0.5
  system.gravity = new Vector3(0, -3, 0)
  system.updateSpeed = 1 / 60 // Vreme zivota je onda otprilike u sekundama.
  system.start()
  return system
}
