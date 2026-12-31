# Telefoanele se leagă direct de laptop, prin WebRTC

Jocul e găzduit pe GitHub Pages, care servește doar fișiere statice, deci nu putem avea un server propriu care să lege telefoanele de ecranul central. Am ales WebRTC prin PeerJS: serviciul public gratuit PeerJS face doar conectarea inițială, iar laptopul ține toată starea jocului.

## Alternative

- **Server WebSocket pe laptop:** merge și fără internet, dar trebuie instalat și pornit de fiecare dată.
- **Server găzduit:** cel mai sigur pe orice rețea, dar înseamnă încă un serviciu de întreținut.

## Consecințe

- Unele rețele blochează legătura directă; soluția e același Wi-Fi sau un hotspot.
- Dacă serviciul PeerJS e indisponibil, nu se pot conecta telefoane noi.
- Toată comunicarea e în `js/net.js`, deci se poate înlocui fără a atinge regulile jocului.
