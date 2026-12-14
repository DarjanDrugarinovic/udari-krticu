import { MeshBuilder, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { AdvancedDynamicTexture, Button, Control, StackPanel, TextBlock } from '@babylonjs/gui'
import { DIFFICULTIES, Difficulty } from './difficulty'
import { TopScores } from './scores'

/** Sta se desava na klik na dugmad table (povezuje se u scene.ts). */
export interface PanelActions {
  onDifficulty: (difficulty: Difficulty) => void
  onAgain: () => void
  onMenu: () => void
  onCalibrate: () => void
}

/**
 * Tabla (meni u prostoru) koja "lebdi" iza stola, napravljena od Babylon GUI-ja na ravni.
 * Ima cetiri prikaza: meni (izbor tezine), uputstvo, igra (poeni i vreme) i kraj (rezultat).
 * U VR-u se dugmad pritiskaju zrakom kontrolera (okidac), na desktopu misem.
 */
export class Panel {
  private readonly title: TextBlock
  private readonly menuView: StackPanel
  private readonly playView: StackPanel
  private readonly endView: StackPanel
  private readonly helpView: StackPanel
  private readonly calibrateButton: Button
  private readonly playInfo: TextBlock
  private readonly endInfo: TextBlock
  private readonly topLines: TextBlock[] = []
  private readonly comboPopup: TextBlock
  private popupTimer = 0
  private vrMode = false

  /** position je u odnosu na sto (parent), pa se tabla pomera zajedno sa stolom. */
  public constructor (scene: Scene, parent: TransformNode, position: Vector3, actions: PanelActions) {
    const plane = MeshBuilder.CreatePlane('panel', { width: 0.9, height: 0.7 }, scene)
    plane.parent = parent
    plane.position.copyFrom(position)

    // Tekstura sa GUI elementima se crta po ravni (1024x800 piksela).
    const ui = AdvancedDynamicTexture.CreateForMesh(plane, 1024, 800)
    ui.background = '#1e272ecc'

    const stack = new StackPanel()
    stack.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER
    ui.addControl(stack)

    this.title = text(80)
    stack.addControl(this.title)

    // Meni: dugme za svaku tezinu i (samo u VR-u) podesavanje visine stola.
    this.menuView = new StackPanel()
    stack.addControl(this.menuView)
    const menuInfo = text(48)
    menuInfo.text = 'Izaberi težinu:'
    this.menuView.addControl(menuInfo)
    const difficultyRow = row()
    for (const difficulty of DIFFICULTIES) {
      difficultyRow.addControl(button(difficulty.label, difficulty.color, () => actions.onDifficulty(difficulty)))
    }
    this.menuView.addControl(difficultyRow)
    this.calibrateButton = button('Podesi sto', '#2980b9', actions.onCalibrate)
    this.calibrateButton.paddingTop = '20px'
    this.calibrateButton.height = '140px'
    this.menuView.addControl(this.calibrateButton)
    const helpButton = button('Kako se igra?', '#8e44ad', () => this.showHelp())
    helpButton.width = '480px'
    helpButton.paddingTop = '20px'
    this.menuView.addControl(helpButton)

    // Uputstvo: pravila i vrednost svake krtice, pa dugme Nazad u meni.
    this.helpView = new StackPanel()
    stack.addControl(this.helpView)
    const rules = text(42, 6)
    rules.text = [
      'Udaraj krtice čekićem pre nego što se sakriju.',
      'Krtica +1   •   Zlatna +3',
      'Sa kacigom +2 (treba je udariti dva puta)',
      'Bomba −2: nju ne udaraj!',
      '5 pogodaka zaredom = x2, 10 zaredom = x3',
      'Runda traje 60 sekundi.',
    ].join('\n')
    this.helpView.addControl(rules)
    const backButton = button('Nazad', '#7f8c8d', () => this.showMenu())
    backButton.paddingTop = '20px'
    this.helpView.addControl(backButton)

    // Igra: poeni i vreme.
    this.playView = new StackPanel()
    stack.addControl(this.playView)
    this.playInfo = text(64, 3)
    this.playView.addControl(this.playInfo)
    // Kratka poruka "x2!" kada kombo poraste; stoji preko table, desno gore.
    this.comboPopup = text(140)
    this.comboPopup.color = '#f1c40f'
    this.comboPopup.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT
    this.comboPopup.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP
    this.comboPopup.width = '300px'
    this.comboPopup.top = '20px'
    this.comboPopup.isVisible = false
    ui.addControl(this.comboPopup)

    // Kraj: rezultat i dugmad Ponovo / Meni.
    this.endView = new StackPanel()
    stack.addControl(this.endView)
    this.endInfo = text(52, 2)
    this.endView.addControl(this.endInfo)
    for (let i = 0; i < 5; i++) {
      const line = text(40)
      this.topLines.push(line)
      this.endView.addControl(line)
    }
    const endRow = row()
    endRow.addControl(button('Ponovo', '#27ae60', actions.onAgain))
    endRow.addControl(button('Meni', '#7f8c8d', actions.onMenu))
    this.endView.addControl(endRow)

    this.showMenu()
  }

  /** Dugme "Podesi sto" se vidi samo u VR-u. */
  public setVrMode (vr: boolean): void {
    this.vrMode = vr
    this.calibrateButton.isVisible = vr
  }

  public showMenu (): void {
    this.title.text = 'Udari krticu'
    this.show(this.menuView)
    this.calibrateButton.isVisible = this.vrMode
  }

  public showPlaying (score: number, secondsLeft: number, multiplier: number): void {
    this.title.text = 'Udari krticu'
    this.playInfo.text = `Poeni: ${score}\nVreme: ${Math.ceil(secondsLeft)}\nKombo: x${multiplier}`
    this.playInfo.color = multiplier > 1 ? '#f1c40f' : 'white' // Zuto dok traje kombo.
    this.show(this.playView)
  }

  /** Na sekundu prikazuje novi mnozilac, npr. "x2!". */
  public showComboPopup (multiplier: number): void {
    this.comboPopup.text = `x${multiplier}!`
    this.comboPopup.isVisible = true
    clearTimeout(this.popupTimer)
    this.popupTimer = window.setTimeout(() => { this.comboPopup.isVisible = false }, 1000)
  }

  /** Kraj runde: poeni i najboljih 5 za tu tezinu; novi rezultat je istaknut zutom bojom. */
  public showEnd (score: number, difficulty: Difficulty, top: TopScores): void {
    this.comboPopup.isVisible = false
    this.title.text = 'Kraj!'
    this.endInfo.text = `Tvoji poeni: ${score}\nNajboljih 5 (${difficulty.label}):`
    this.topLines.forEach((line, i) => {
      const isNew = i === top.newIndex
      const value = top.scores[i] ?? '-'
      line.text = isNew ? `${i + 1}. ${value}  ← novo!` : `${i + 1}. ${value}`
      line.color = isNew ? '#f1c40f' : 'white'
    })
    this.show(this.endView)
  }

  public showHelp (): void {
    this.title.text = 'Kako se igra'
    this.show(this.helpView)
  }

  /** Prikazuje samo jedan od cetiri prikaza. */
  private show (view: StackPanel): void {
    for (const v of [this.menuView, this.helpView, this.playView, this.endView]) v.isVisible = v === view
  }
}

function text (fontSize: number, lines = 1): TextBlock {
  const block = new TextBlock()
  block.color = 'white'
  block.fontSize = fontSize
  block.height = `${fontSize * 1.4 * lines}px`
  return block
}

/** Red sa dugmadima jedno pored drugog. */
function row (): StackPanel {
  const panel = new StackPanel()
  panel.isVertical = false
  panel.height = '140px'
  return panel
}

function button (label: string, color: string, onClick: () => void): Button {
  const b = Button.CreateSimpleButton(label, label)
  b.width = '320px'
  b.height = '140px'
  b.paddingLeft = b.paddingRight = '12px'
  b.paddingTop = b.paddingBottom = '10px'
  b.color = 'white'
  b.fontSize = 52
  b.background = color
  b.cornerRadius = 20
  b.onPointerClickObservable.add(onClick)
  return b
}
