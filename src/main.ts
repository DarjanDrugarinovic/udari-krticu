import { Engine } from '@babylonjs/core'
import '@babylonjs/loaders' // Potrebno da bi se ucitali 3D modeli kontrolera u VR-u.
import { createScene } from './scene'

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement
const engine = new Engine(canvas, true)

createScene(engine, canvas).then(scene => {
  engine.runRenderLoop(() => scene.render())
})

window.addEventListener('resize', () => engine.resize())
