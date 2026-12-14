// Pravi sve zvuke igre (WAV fajlove) od obicnih talasa i suma, bez tudjih snimaka.
// Pokretanje: node scripts/make-sounds.mjs  ->  public/sounds/*.wav
import { mkdirSync, writeFileSync } from 'node:fs'

const RATE = 22050 // Uzoraka u sekundi (dovoljno za kratke efekte i muziku).
const OUT = new URL('../public/sounds/', import.meta.url)

/** Zapisuje niz uzoraka (-1..1) kao 16-bitni mono WAV. */
function writeWav (name, samples) {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2))
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8)
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36); header.writeUInt32LE(data.length, 40)
  writeFileSync(new URL(name, OUT), Buffer.concat([header, data]))
}

/** Prazan niz uzoraka trajanja `seconds`. */
const silence = seconds => new Float32Array(Math.round(seconds * RATE))

/** Ton sa frekvencijom koja klizi od f0 do f1; env daje jacinu u vremenu (0..1). */
function tone (out, start, length, f0, f1, volume, wave = Math.sin, env = t => 1 - t) {
  let phase = 0
  const n = Math.round(length * RATE)
  const offset = Math.round(start * RATE)
  for (let i = 0; i < n && offset + i < out.length; i++) {
    const t = i / n
    phase += 2 * Math.PI * (f0 + (f1 - f0) * t) / RATE
    out[offset + i] += wave(phase) * volume * env(t)
  }
}

const triangle = p => 2 / Math.PI * Math.asin(Math.sin(p))
const square = p => (Math.sin(p) >= 0 ? 0.6 : -0.6)
const noteHz = midi => 440 * 2 ** ((midi - 69) / 12) // MIDI broj note -> frekvencija.

mkdirSync(OUT, { recursive: true })

// Iskakanje krtice: kratko "pup" koje klizi navise.
const pop = silence(0.15)
tone(pop, 0, 0.15, 280, 900, 0.7, Math.sin, t => Math.sin(Math.PI * t))
writeWav('pop.wav', pop)

// Udarac: dubok "bonk" (ton koji pada) + kratak sum udarca.
const hit = silence(0.25)
tone(hit, 0, 0.25, 180, 55, 0.9, Math.sin, t => (1 - t) ** 2)
for (let i = 0; i < 0.04 * RATE; i++) hit[i] += (Math.random() * 2 - 1) * 0.5 * (1 - i / (0.04 * RATE))
writeWav('hit.wav', hit)

// Kraj runde: kratka fanfara C - E - G - C.
const end = silence(0.9)
;[72, 76, 79, 84].forEach((midi, i) => tone(end, i * 0.14, i === 3 ? 0.45 : 0.16, noteHz(midi), noteHz(midi), 0.45, triangle, t => 1 - t * 0.8))
writeWav('end.wav', end)

// Muzika: 8 sekundi (4 takta na 120 BPM) koji se ponavljaju bez prekida.
const BEAT = 0.5
const music = silence(16 * BEAT)
const bass = [48, 48, 55, 55, 53, 53, 55, 50] // Bas po pola takta (C, G, F, G...).
bass.forEach((midi, i) => {
  for (let b = 0; b < 2; b++) tone(music, (i * 2 + b) * BEAT, BEAT * 0.9, noteHz(midi), noteHz(midi), 0.35, triangle, t => 1 - t)
})
const melody = [72, 74, 76, 79, 76, 74, 72, 67, 69, 72, 74, 76, 74, 72, 69, 72] // Pentatonika.
melody.forEach((midi, i) => tone(music, i * BEAT, BEAT * 0.45, noteHz(midi), noteHz(midi), 0.12, square, t => 1 - t))
// Tihi "cin-cin" na svaki udarac takta.
for (let i = 0; i < 16; i++) {
  const offset = Math.round(i * BEAT * RATE)
  for (let j = 0; j < 0.03 * RATE; j++) music[offset + j] += (Math.random() * 2 - 1) * 0.08 * (1 - j / (0.03 * RATE))
}
writeWav('music.wav', music)

console.log('Zvuci su napravljeni u public/sounds/')
