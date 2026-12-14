# Udari krticu

Mala VR igra „udari krticu” (whack-a-mole) napravljena u Babylon.js-u uz WebXR.
Radi u browseru na Meta Quest naočarima, a može da se pokrene i na običnom računaru.

Ispred igrača, u visini pojasa, nalazi se sto sa 3x3 rupe. Iz nasumičnih rupa iskaču krtice
(i poneka bomba) i posle kratkog vremena se vraćaju nazad. Igrač drži čekić (u VR-u po jedan u
svakoj ruci) i treba da skupi što više poena za 60 sekundi. Kako runda odmiče, krtice iskaču sve
češće i kraće ostaju gore. Na tabli iza stola je meni, a tokom igre poeni, vreme i kombo.

**Igraj odmah:** https://darjandrugarinovic.github.io/udari-krticu/ (na Quest-u otvori link u pregledaču i klikni ikonu naočara).

## Pravila igre

**Težine** (bira se u meniju na tabli):

| Težina | Nova krtica na | Krtica ostaje gore | Vrste |
|--------|----------------|--------------------|-------|
| Lako | 1,4 s → 0,7 s | 1,9 s → 1,0 s | uglavnom obične, retko bombe |
| Srednje | 1,1 s → 0,45 s | 1,5 s → 0,7 s | više krtica sa šlemom i bombi |
| Teško | 0,8 s → 0,3 s | 1,1 s → 0,5 s | mnogo šlemova i bombi |

(Prvi broj važi na početku runde, drugi na kraju; tačna mešavina vrsta je u `difficulty.ts`.)

**Vrste krtica:**

- **Obična** (braon): +1 poen.
- **Zlatna**: retka, kraće ostaje gore, +3 poena.
- **Sa šlemom** (sivi šlem): treba je udariti dva puta - prvi udarac obori šlem, drugi donosi +2 poena.
- **Bomba** (crna kugla sa fitiljem): udarac oduzima 2 poena (rezultat ne ide ispod 0), ekran
  kratko pocrveni i kombo se prekida. Ako se bomba pusti da ode, ništa se ne dešava.

**Kombo:** dobri udarci zaredom množe poene - od 5. udarca zaredom poeni se računaju x2, od 10. x3.
Kombo se prekida kada obična, zlatna ili krtica sa šlemom ode nepogođena, ili kada se udari bomba.
Trenutni množilac piše na tabli, a kada poraste, na tabli kratko zasvetli „x2!” ili „x3!”.

**Rezultati:** za svaku težinu čuva se 5 najboljih rezultata (u browseru, `localStorage`).
Na kraju runde tabla ih prikazuje, a novi rezultat je istaknut žutom bojom ako je ušao među 5 najboljih.

**Visina stola (VR):** sekundu posle ulaska u VR sto se sam podesi na visinu pojasa: oko 0,6 visine
očiju od poda, ali ne niže od 0,6 m i ne više od 1,1 m. Dugme **Podesi sto** u meniju ponovo meri
visinu (korisno ako je igrač seo ili ustao). Na računaru sto je uvek na 0,8 m.

## Pokretanje

Potrebno je:

1. [Node.js](https://nodejs.org/) (npm dolazi uz njega)
2. Google Chrome sa ekstenzijom [WebXR API Emulator](https://chrome.google.com/webstore/detail/webxr-api-emulator/mjddjgeghkdijejnciaefnkjmkafnnje) (za probu na računaru bez naočara)

Komande (u folderu projekta):

```
npm install
npm run dev
```

Zatim:

- **Računar:** u Chrome-u otvori `https://localhost:8000`.
- **Meta Quest:** naočare i laptop moraju biti na istoj Wi-Fi mreži. U Quest browseru otvori
  `https://<ip-adresa-laptopa>:8000` (adresu ispisuje `npm run dev` u redu `Network`).
  Browser će upozoriti da sertifikat nije pouzdan; izaberi „Advanced” pa „Proceed”.
- Obrati pažnju na **s** u `https` - WebXR radi samo preko sigurne veze.
  Sertifikat pravi `vite-plugin-mkcert` sam, pri prvom pokretanju.

Ostale komande:

- `npm start` - pokreće dev server i proveru TypeScript tipova istovremeno
- `npm run build` - provera tipova (`tsc`) i pravljenje verzije za objavu u folderu `dist`
- `npm run preview` - pokreće napravljenu verziju iz `dist`
- `npm run deploy` - napravi igru i objavi je na GitHub Pages (grana `gh-pages`); posle minut-dva nova verzija je na linku iznad

## Kontrole

**U VR-u (Quest):**

- Pritisni dugme za ulazak u VR (naočare, dole desno na stranici).
- Čekić je stalno u **obe ruke** (po jedan zakačen za svaki kontroler, ne treba ih hvatati). Udarati se može i jednim i drugim.
- Zrakom kontrolera nanišani dugme na tabli (**Lako** / **Srednje** / **Teško**, **Podesi sto**, posle runde **Ponovo** / **Meni**) i pritisni okidač.
- Udari krticu glavom čekića dok je gore. Vibrira kontroler one ruke kojom si udario.
- Zvuk iskakanja dolazi iz rupe iz koje je krtica iskočila (prostorni zvuk), pa se čuje sa koje strane je.

**Na računaru:**

- Klikni mišem težinu na tabli. Čekić uvek cilja rupu najbližu mišu (žuti prsten pokazuje koju), a klik ga zamahne nadole. Poen dobiješ kada glava čekića udari krticu.
- Posle runde: **Ponovo** (ista težina) ili **Meni**.
- Strelice (ili WASD) pomeraju kameru; miš je zauzet čekićem, pa ne okreće kameru.
- Sa WebXR emulatorom može da se uđe u „VR” i kontroleri pomeraju čekiće.

## Kako radi

Kod je u folderu `src`:

| Fajl | Šta radi |
|------|----------|
| `main.ts` | Pravi Babylon `Engine` nad `<canvas>` elementom, poziva `createScene` i pokreće petlju crtanja. |
| `scene.ts` | Pravi scenu: kameru za desktop, svetla, nebo i pod (iz `environment.ts`), WebXR (`createDefaultXRExperienceAsync`, bez teleporta) i povezuje sto, krtice, čekiće, zvuke, efekte, tablu i igru. Ovde je i podešavanje visine stola u VR-u (`calibrateTable`) i desktop upravljanje: čekić prati miš (`pointOnTable`), a klik pokreće zamah. |
| `board.ts` | Klasa `Board`: sto sa 3x3 tamna diska kao rupama. Sve što pripada stolu (rupe, krtice, tabla, čekić dok leži) je dete čvora `root`, pa `setHeight` pomera ceo sto gore-dole. |
| `mole.ts` | Klasa `Mole`: jedna rupa sa krticom od prostih oblika (kapsula, sfere), sa šlemom (polusfera) i bombom (crna sfera, fitilj, iskra). Pomera se gore-dole, zna da li je gore (`isHittable`) i slobodna (`isDown`), a posle udarca je kratko ošamućena (spljošti se, kruže zvezdice). |
| `moleTypes.ts` | Vrste krtica (obična, zlatna, sa šlemom, bomba), njihovi poeni i nasumičan izbor vrste prema mešavini (`pickType`). |
| `difficulty.ts` | Tri težine: koliko često krtice iskaču, koliko ostaju gore i mešavina vrsta. |
| `hammer.ts` | Klasa `Hammer`: čekić od dva cilindra (drška i glava). U VR-u ima dva čekića, svaki postaje dete svog kontrolera (`controller.grip`). Na desktopu desni čekić prati miš (`aimAt`) i zamahuje oko šake (`swing`, `updateDesktop`). Ima `vibrate()` za haptiku svog kontrolera. |
| `game.ts` | Klasa `Game`: tajmer od 60 s, iskakanje krtica, provera udarca oba čekića, poeni, kombo i kraj runde. |
| `panel.ts` | Klasa `Panel`: tabla (meni) u prostoru od Babylon GUI-ja (`AdvancedDynamicTexture.CreateForMesh`) sa tri prikaza: meni, igra (poeni, vreme, kombo i poruka „x2!”) i kraj (5 najboljih, Ponovo, Meni). |
| `audio.ts` | Klasa `Sounds`: prostorni zvuci (iskakanje, udarac, bomba) zakačeni za svaku rupu, zvuk kraja runde i muzika tokom runde. Slušalac prati aktivnu kameru. |
| `environment.ts` | Nebo (lopta sa prelazom boja) i pod (parket) nacrtani u kodu preko `DynamicTexture`, bez slika. |
| `scripts/make-sounds.mjs` | Pravi sve zvuke i muziku (`public/sounds/*.wav`) od talasa i šuma. Pokreće se sa `node scripts/make-sounds.mjs`. |
| `effects.ts` | Klasa `Effects`: prasak čestica na mestu udarca (`ParticleSystem`, tekstura nacrtana u kodu) i crveni blesak kada se udari bomba. |
| `scores.ts` | 5 najboljih rezultata za svaku težinu u `localStorage` (`addScore`). |

Najvažniji delovi:

- **Udarac:** u `game.ts` se pre svakog frejma (`onBeforeRenderObservable`) za svaku krticu koja je gore
  i za svaki čekić proverava `hammer.head.intersectsMesh(mole.hitMesh)`, tj. da li se granične kutije
  glave čekića i tela krtice (ili bombe) preklapaju. Fizika se ne koristi.
- **Težina:** `t` ide od 0 (početak runde) do 1 (kraj). Vreme do sledeće krtice i vreme koliko krtica
  ostaje gore računaju se linearnom interpolacijom (`lerp`) između vrednosti izabrane težine za početak i kraj.
- **Visina stola:** u VR-u (referentni prostor `local-floor`) `y` XR kamere je visina očiju iznad poda.
  Sto dobija visinu `0,6 × visina očiju`, ograničeno na 0,6-1,1 m (`board.setHeight`).
- **Haptika:** `motionController.pulse(jačina, trajanje)` na kontroleru čekića koji je udario; ako kontroler
  to ne podržava, greška se ignoriše.
- **Zvuk:** novi Babylon audio engine (`CreateAudioEngineAsync`, `CreateSoundAsync` sa `spatialEnabled`).
  Zvuci su zakačeni za čvor krtice (`sound.spatial.attach`), a slušalac za aktivnu kameru
  (`listener.attach`), pa se u VR-u čuje iz koje rupe dolazi zvuk. Browser dozvoljava zvuk tek posle
  prvog klika na stranicu; ako zvuk ne radi, igra ide bez njega.
- **Čestice:** `ParticleSystem` sa `manualEmitCount` izbaci 40-60 čestica odjednom na mestu udarca.

Zvuci i teksture u `public/assets` su preuzeti iz projekta Hoops VR.

## Zvuci i slike

Igra ne koristi nijedan tuđi fajl. Sve je napravljeno za ovaj projekat:
- **Zvuci i muzika** su generisani skriptom `scripts/make-sounds.mjs` od sinusnih, trouglastih i kvadratnih talasa i šuma.
- **Nebo i pod** su nacrtani u kodu (`environment.ts`).
- **Krtice, čekići, sto, bomba i efekti** su napravljeni od prostih Babylon oblika (kapsula, sfera, cilindar, kutija) i čestica sa teksturom nacrtanom u kodu.
- **Ikonica taba** (`public/favicon.svg`) je nacrtana za ovaj projekat.

