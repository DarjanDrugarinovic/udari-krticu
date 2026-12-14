import { Color3, DynamicTexture, Mesh, MeshBuilder, Scene, StandardMaterial, Texture } from '@babylonjs/core'

/**
 * Okruzenje bez ijedne slike: nebo i pod se crtaju u kodu (DynamicTexture = platno po kome
 * crtamo kao po HTML canvas-u), pa igra nema tudjih fajlova.
 */

/** Nebo: velika lopta iznutra obojena prelazom od svetloplave gore do bele kod horizonta. */
export function createSky (scene: Scene): void {
  const texture = new DynamicTexture('skyTexture', { width: 4, height: 256 }, scene, false)
  const ctx = texture.getContext()
  const gradient = ctx.createLinearGradient(0, 0, 0, 256)
  gradient.addColorStop(0, '#3a7bd5') // Vrh neba.
  gradient.addColorStop(0.5, '#a8d4f5') // Horizont.
  gradient.addColorStop(1, '#e8f4fc') // Ispod horizonta (zaklonjeno podom).
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 4, 256)
  texture.update()

  const sky = MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 16, sideOrientation: Mesh.BACKSIDE }, scene)
  const material = new StandardMaterial('skyMat', scene)
  material.emissiveTexture = texture // Nebo "svetli" samo, ne zavisi od svetla u sceni.
  material.disableLighting = true
  sky.material = material
  sky.isPickable = false
  sky.infiniteDistance = true // Nebo uvek ostaje "daleko", koliko god se igrac pomerao.
}

/** Pod: parket nacrtan u kodu (daske razlicitih nijansi sa tamnim fugama), ponovljen preko poda. */
export function createFloor (scene: Scene): Mesh {
  const size = 512
  const texture = new DynamicTexture('floorTexture', size, scene, true)
  const ctx = texture.getContext()
  const plankHeight = size / 8
  const shades = ['#d9a877', '#c4935f', '#e3b585', '#b9875a']
  for (let row = 0; row < 8; row++) {
    // Svaki red dasaka je pomeren za pola daske, kao na pravom parketu.
    const shift = row % 2 === 0 ? 0 : size / 4
    for (let col = -1; col < 2; col++) {
      ctx.fillStyle = shades[(row + col + 4) % shades.length]
      ctx.fillRect(col * size / 2 + shift, row * plankHeight, size / 2, plankHeight)
      ctx.fillStyle = '#4a2e18' // Fuga izmedju dasaka.
      ctx.fillRect(col * size / 2 + shift, row * plankHeight, 5, plankHeight)
    }
    ctx.fillRect(0, row * plankHeight, size, 4)
  }
  texture.update()
  // DynamicTexture se po defaultu ne ponavlja (CLAMP), a pod treba da bude poplocan njome.
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  texture.uScale = texture.vScale = 10
  texture.anisotropicFilteringLevel = 8 // Daske ostaju ostre i kada se pod gleda pod uglom.

  const ground = MeshBuilder.CreateGround('ground', { width: 20, height: 20 }, scene)
  const material = new StandardMaterial('groundMat', scene)
  material.diffuseTexture = texture
  material.specularColor = new Color3(0.1, 0.1, 0.1)
  ground.material = material
  return ground
}
