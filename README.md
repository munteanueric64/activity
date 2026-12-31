# Mimă & Co.

Joc de petrecere pe 2–6 echipe: desenezi pe foaie, explici sau mimezi. Tabla stă pe laptop, iar fiecare echipă își vede cartonașul pe un telefon. Proiect personal, cu grafică, sunete și cuvinte proprii.

## Cum se joacă

1. Deschideți pagina pe laptop, alegeți echipele și lungimea tablei (24, 40 sau 48 de câmpuri).
2. Câte un telefon din fiecare echipă scanează codul QR și își alege echipa.
3. Echipa la rând alege pe telefon un cartonaș de 3, 4 sau 5. Se joacă doar cuvântul evidențiat, după culoarea câmpului. De la start se joacă prima culoare de pe tablă.
4. Înainte de Start se poate cere o singură dată „Alt cartonaș”. După Start sunt 60 de secunde.
5. Ghicit: pionul avansează cu cifra de pe cartonaș. Neghicit: rămâne pe loc.
6. **Rundă deschisă** (cuvânt roșu): ghicesc toate echipele. Echipa proprie avansează 6; dacă ghicește alta, ea avansează 4, iar echipa jucătorului 2.
7. Un pion ajuns din urmă merge 3 câmpuri înapoi sau la primul câmp liber din spate. Nu și în runda deschisă.
8. Câștigă prima echipă ajunsă la final.

## Vorbă & Co. (în `alias/`)

Al doilea joc, de explicat cuvinte contra cronometru, cu același laptop și aceleași telefoane:

1. O echipă are 60 de secunde. Jucătorul cu telefonul explică pe rând cuvintele evidențiate, fără cuvântul în sine, derivate sau traduceri. Numărul jucat (1–8) e cel de pe câmpul pionului.
2. **Ghicit** înseamnă +1, **Sari** înseamnă −1, și pentru o greșeală de explicare. Pionul nu merge niciodată înapoi.
3. Când expiră timpul, ultimul cuvânt îl pot ghici toate echipele: +1 pentru cine îl ghicește, fără penalizare dacă nu-l știe nimeni.
4. La final de tură se verifică lista; o atingere pe un cuvânt îl corectează. Apoi se mută pionii.
5. **Rundă deschisă** (câmp cu stea): fiecare cuvânt îl primește echipa care îl ghicește. Cuvintele sărite scad doar echipei la rând.
6. Câștigă prima echipă ajunsă la final. Dacă ajung mai multe în aceeași tură, are prioritate echipa la rând, apoi următoarele în ordine.

Cuvintele sunt în [`alias/js/words.js`](alias/js/words.js), într-o singură listă care se poate edita direct. Un cuvânt jucat revine abia după ce se termină lista. Jocul folosește conexiunea, tabla, sunetele și fonturile din folderele comune, deci `alias/` nu se poate publica separat.

## Publicare pe GitHub Pages

*Settings → Pages → Deploy from a branch*, apoi branch-ul dorit și folderul `/ (root)`. Nu există pas de build. Mimă & Co. apare la adresa principală, iar Vorbă & Co. la aceeași adresă urmată de `alias/`.

## Conexiune

Laptopul și telefoanele au nevoie de internet. Dacă un telefon nu se conectează, puneți toate dispozitivele pe același Wi-Fi sau pe hotspot. Vezi [decizia tehnică](docs/adr/0001-telefoane-prin-webrtc.md).

## Cuvinte (Mimă & Co.)

Toate sunt în [`js/words.js`](js/words.js) și se pot edita direct: 360 de cartonașe, câte 120 pentru fiecare cifră. Laptopul ține minte cartonașele jucate, iar un joc nou începe cu cele rămase.

## Dezvoltare

```bash
npm install
npm test      # reguli și lista de cuvinte
npm run e2e   # laptop + două telefoane în browser; are nevoie de Playwright
npm start     # http://localhost:8080 și http://localhost:8080/alias/
```

Biblioteci: PeerJS și qrcode-generator (MIT). Fonturi: Baloo 2, Patrick Hand, Carlito (OFL).
