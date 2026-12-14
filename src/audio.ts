import {
  AudioEngineV2,
  CreateAudioEngineAsync,
  CreateSoundAsync,
  CreateSoundBufferAsync,
  Scene,
  StaticSound,
  StaticSoundBuffer,
  TransformNode,
} from '@babylonjs/core'

/** Zvuci jedne rupe: svi su prostorni (3D) i zakaceni za cvor krtice u toj rupi. */
interface HoleSounds {
  pop: StaticSound
  hit: StaticSound
  boom: StaticSound
}

/**
 * Svi zvuci igre (novi Babylon audio engine).
 * Zvuci krtica su prostorni: cuju se iz rupe u kojoj je krtica, pa se u VR-u (i sa slusalicama)
 * cuje sa koje strane je iskocila. "Slusalac" (usi igraca) prati aktivnu kameru.
 * Ako ucitavanje ne uspe, metode ne rade nista i igra ide bez zvuka.
 */
export class Sounds {
  private holes: HoleSounds[] = []
  private end: StaticSound | null = null
  private music: StaticSound | null = null

  /** moleNodes: cvor krtice za svaku rupu (zvuk prati njegov polozaj, i kada se sto pomeri). */
  public async load (scene: Scene, moleNodes: TransformNode[]): Promise<void> {
    try {
      // Zvuk krene posle prvog klika na stranicu (pravilo browsera).
      const engine = await CreateAudioEngineAsync({ disableDefaultUI: true, resumeOnInteraction: true })
      followActiveCamera(scene, engine)

      // Svaki fajl se ucitava jednom (buffer), a svaka rupa dobija svoje zvukove od istih buffera.
      const [popBuffer, hitBuffer, endBuffer] = await Promise.all([
        CreateSoundBufferAsync(`${import.meta.env.BASE_URL}sounds/pop.wav`),
        CreateSoundBufferAsync(`${import.meta.env.BASE_URL}sounds/hit.wav`),
        CreateSoundBufferAsync(`${import.meta.env.BASE_URL}sounds/end.wav`),
      ])
      this.holes = await Promise.all(moleNodes.map(async node => ({
        pop: await spatialSound(popBuffer, node, 1, 0.6),
        hit: await spatialSound(hitBuffer, node, 1, 1),
        boom: await spatialSound(hitBuffer, node, 0.5, 1), // Bomba: isti zvuk, sporiji i dublji.
      })))
      this.end = await CreateSoundAsync('end', endBuffer)
      // Muzika u pozadini: nije prostorna, tiha je i ponavlja se dok traje runda.
      this.music = await CreateSoundAsync('music', `${import.meta.env.BASE_URL}sounds/music.wav`, { loop: true, volume: 0.25 })
    } catch (error) {
      console.warn('Zvuk nije dostupan', error)
    }
  }

  /** Krtica je iskocila iz rupe broj `hole`. */
  public pop (hole: number): void {
    this.holes[hole]?.pop.play()
  }

  public hit (hole: number): void {
    this.holes[hole]?.hit.play()
  }

  public boom (hole: number): void {
    this.holes[hole]?.boom.play()
  }

  public roundEnd (): void {
    this.music?.stop()
    this.end?.play()
  }

  public musicStart (): void {
    this.music?.stop()
    this.music?.play()
  }
}

/** Prostorni zvuk zakacen za cvor: jacina i strana zvuka zavise od polozaja cvora u odnosu na slusaoca. */
async function spatialSound (buffer: StaticSoundBuffer, node: TransformNode, playbackRate: number, volume: number): Promise<StaticSound> {
  const sound = await CreateSoundAsync(node.name, buffer, {
    playbackRate,
    volume,
    spatialEnabled: true,
    spatialPanningModel: 'HRTF', // Bolji osecaj pravca u slusalicama.
    spatialMinDistance: 0.3, // Do 30 cm zvuk je najjaci, dalje polako slabi.
  })
  sound.spatial.attach(node)
  return sound
}

/**
 * Slusalac je zakacen za aktivnu kameru. Kada se udje u VR, aktivna kamera postaje
 * XR kamera (glava igraca), pa slusaoca prebacujemo na nju.
 */
function followActiveCamera (scene: Scene, engine: AudioEngineV2): void {
  engine.listener.attach(scene.activeCamera)
  scene.onActiveCameraChanged.add(() => engine.listener.attach(scene.activeCamera))
}
