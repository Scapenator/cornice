# 🕰️ Cornice Orologio

**Trasforma un vecchio iPad in un orologio da tavolo con meteo, calendario, sveglie e cornice per le foto.**

È una web app: non passa dall'App Store e non richiede jailbreak. Si apre in Safari, si aggiunge alla schermata Home e si usa a tutto schermo. È pensata per i dispositivi che non ricevono più aggiornamenti, come l'**iPad Air di prima generazione (iOS 12)**.

### 👉 [Apri l'app](https://scapenator.github.io/cornice/)

![Pagina orologio con quadrante cronografo](screenshot/orologio.png)

## Le pagine

Si passa da una all'altra scorrendo a destra o a sinistra.

| Orologio e meteo | Meteo |
|:---:|:---:|
| ![Orologio e meteo](screenshot/orologio-meteo.png) | ![Meteo](screenshot/meteo.png) |
| **Calendario** | **Cornice foto** |
| ![Calendario](screenshot/calendario.png) | ![Cornice foto](screenshot/foto.png) |

## Cosa fa

- **Orologio**: sei quadranti (Digitale, Classico con fasi lunari, Cronografo, Moderno, Quadrato, Notte) e sfondi a scelta.
- **Meteo**: condizioni attuali, previsioni orarie e dei prossimi 5 giorni, vento, umidità, indice UV, pioggia, alba e tramonto.
- **Calendario**: vista mensile con le festività italiane e impegni aggiunti a mano.
- **Cornice foto**: foto divise in album, con intervallo, ordine e dimensione dell'ora regolabili.
- **Sveglie**: più sveglie con giorni, nota, cinque suoni e posticipa.
- **Cambio pagina automatico**: orologio, meteo e calendario possono scorrere da soli, ogni 10 secondi fino a 10 minuti. La cornice foto resta fuori dal giro.
- **Luminosità e volume**: due cursori nelle impostazioni, per lo schermo e per le sveglie.
- **Ore notturne**: quadrante e luminosità più adatti al buio.
- **Orizzontale e verticale**: ogni pagina si adatta all'orientamento.

| Sveglia | In verticale |
|:---:|:---:|
| <img src="screenshot/sveglia.png" alt="Modifica di una sveglia" width="520"> | <img src="screenshot/verticale.png" alt="Pagina meteo in verticale" width="300"> |

## Installazione su iPad

1. Apri **https://scapenator.github.io/cornice/** in **Safari**.
2. Tocca **Condividi → Aggiungi alla schermata Home**.
3. Apri l'app **dall'icona** e scegli da lì località, foto e sveglie: ha una memoria separata da quella di Safari.
4. In **Impostazioni → Schermo e luminosità → Blocco automatico** scegli **Mai** e tieni l'iPad in carica.

## Comandi

| Gesto | Cosa fa |
|---|---|
| Scorri a destra / sinistra | Cambia pagina |
| Scorri su / giù sulla metà sinistra dell'orologio | Cambia lo sfondo |
| Scorri su / giù sulla metà destra dell'orologio | Cambia il quadrante |
| Un tocco sulla foto | Pausa / riprendi |
| Due tocchi sulla foto | Foto successiva |
| Ingranaggio | Impostazioni della pagina |

## Limiti

- Luminosità e volume si possono solo abbassare rispetto ai livelli impostati sull'iPad: Safari non permette di comandarli direttamente.
- Le sveglie suonano **solo con l'app aperta e lo schermo acceso**. Dopo ogni avvio bisogna toccare lo schermo una volta, perché iOS lo richiede per riprodurre suoni.
- Gli impegni sono quelli inseriti nell'app, non quelli del Calendario di iOS.
- L'app conserva copie ridotte delle foto. Se lo spazio scarseggia iOS può eliminarle: tieni sempre gli originali.

## Privacy

Foto, impegni, sveglie e impostazioni restano **sul dispositivo**. Non ci sono account, pubblicità o statistiche. Per il meteo l'app invia a Open-Meteo solo il nome della località cercata e le sue coordinate.

## Dettagli tecnici

HTML, CSS e JavaScript senza librerie né compilazione, scritti per funzionare con Safari 12. Dopo la prima apertura l'app parte anche senza rete, grazie a un service worker.

Per provarla in locale basta servire la cartella con un qualsiasi server web, per esempio:

```
npx http-server
```

| File | Contenuto |
|---|---|
| `index.html`, `stile.css` | Struttura e aspetto |
| `disegni.js` | Quadranti, icone meteo e fasi lunari |
| `app.js` | Pagine, gesti, meteo, calendario e impostazioni |
| `foto.js` | Album e presentazione delle foto |
| `sveglie.js` | Sveglie e suoni |
| `sw.js`, `manifest.json` | Uso senza rete e installazione |

Dati meteo di [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Le schermate usano dati di esempio.
