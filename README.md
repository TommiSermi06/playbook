# Playbook

App web per allenatori di football americano: crea il tuo playbook di attacco e di difesa.
Pensata prima di tutto per il computer (mouse e tastiera); la versione per telefono e tablet arriverà dopo.

## Versione 0.76 — stampare una sola sezione

- **Stampa di una sezione**: in «Cosa stampare» ci sono anche le sezioni del playbook («📁 O-LINE · Attacco», con il numero di schemi). Si stampa qualunque foglio (playbook, wristband, call sheet, Linea (OL)…) con i soli schemi di quella sezione, nell'ordine dell'elenco; il nome della sezione va nel titolo
- **⋯ della sezione** nell'elenco → «🖨 Stampa questa sezione»: apre la stampa con la sezione già scelta (anche per lo staff; rinomina, sposta ed elimina restano al proprietario)

## Versione 0.75 — note sulla linea

- **Note sulla linea** (pannello «Linea» dello schema d'attacco): un riquadro per scrivere in generale come blocchiamo in quello schema (chiamate del centro, combo, aggiustamenti contro certi fronti). Si salvano con lo schema (`schema.notaLinea`) e compaiono nel foglio di stampa **«Linea (OL)»**: sotto i compiti nelle schede, su una riga sotto lo schema nella tabella. Col riquadro chiuso, accanto al titolo compare «✎ note»; negli schemi bloccati si leggono soltanto

## Versione 0.74 — copia di sicurezza automatica

- **💾 Copia di sicurezza** (`sicurezza.js`, computer): una volta a settimana, quando apri Playbook sul computer, l'app scarica da sola nella cartella Download un file con tutto: playbook (anche quelli condivisi con te), schemi, formazioni, rosa e depth chart, protezioni, piani partita, sezioni e ordine, partite e scouting. È in più rispetto alla cronologia online: la copia resta sul tuo computer
- **Finestra «💾 Copia di sicurezza»** (home accanto a «Importa», menu ⋯ del playbook, Ctrl+K): ultima e prossima copia, «Scarica una copia adesso», copia automatica sì/no (vale per questo computer)
- **Ripristino**: «I tuoi playbook» → Importa → il file della copia → scegli quali playbook riportare. Tornano come copie accanto a quelli che hai («Offense (copia del 9 dic)»), con schemi, depth chart, piani, partite e scouting; non si sovrascrive niente
- Nel menu ⋯ la vecchia «Esporta (copia di sicurezza)» si chiama ora «Esporta questo playbook in un file» (il file da dare a un altro coach)

## Versione 0.73 — analisi automatica del video nascosta

- **🤖 Analizza il video da solo** è nascosta: sulle riprese vere non leggeva abbastanza bene. Lo scouting resta com'era: video sul computer o link Hudl, e le azioni si segnano a mano (le azioni già salvate dall'analisi restano). Il codice è ancora in `scouting-auto.js`: per riaccenderla, `ANALISI_AUTOMATICA = true` in `scouting-pc.js` e lo script di nuovo in `index.html`

## Versione 0.72 — RB rosa shocking

- Il colore del **back** (RB, FB e chi ritorna i calci negli special teams) è **rosa shocking** in tutta l'app: computer (tema scuro e chiaro), telefono, riunione e stampa (sulla carta un rosa un po' più scuro). Il verde del pallino «sincronizzato» e dei messaggi «fatto» resta verde

## Versione 0.71 — campo verde col tema chiaro

- **Tema chiaro**: il campo è verde erba con linee, tacche e numeri bianchi, come un campo vero (prima era quasi bianco); il RB è un verde più scuro per staccare dal prato; nell'end zone linee e scritta bianche. Il tema scuro resta com'era, e la **stampa resta bianca** (meno inchiostro)

## Versione 0.70 — finestre tutte uguali, su computer e telefono

- **Esc e clic fuori** chiudono tutte le finestre e i menu (prima non andavano in «Stesso schema da un'altra formazione» e nel menu ⋯ del playbook). La riunione, a schermo intero, si chiude con Esc o «✕ Esci»
- **Finestre grandi** (Stampa, Libreria, Condividi) come Piani, Scouting, Depth chart: titolo a sinistra con l'icona e **✕ in alto a destra** al posto del «Chiudi» in fondo. Le finestre piccole di conferma restano con «Annulla» a sinistra e l'azione a destra
- **Menu ⋯ del playbook a gruppi**: «La settimana» (piani, scouting, partite, depth chart, quiz), «Playbook», «Strumenti», poi «Elimina»; «Apri» solo se il playbook non è già aperto
- **Icone senza doppioni**: 🎓 Quiz, 🆚 Cosa batte cosa (🎯 resta solo per la categoria «Passaggio»); ↪ Copia, ⇄ Altra formazione, ☑ Modifica più schemi
- **PIN e Face ID** segue il tema (prima era sempre scura)
- **Telefono**: «Più tardi» leggibile col tema chiaro; nei fogli «Fine» quando le scelte valgono subito (Formazione, Traccia, Giocatori, Account) e «Annulla» sempre a sinistra (anche in «Fine del drive»)

## Versione 0.69 — rifiniture: pannello più corto, testata, ordine uguale ovunque

- **Pannello di destra a riquadri** (`pannello.js`): clic sul titolo di un riquadro per chiuderlo o riaprirlo; l'app ricorda come l'hai lasciato (su questo dispositivo). Di partenza sono chiusi «Difesa/Attacco avversario», «Funziona contro» e «Commenti dello staff». Un riquadro chiuso mostra accanto al titolo cosa c'è dentro (es. «C1 · C3», «#12 · 2 situazioni», «💬 3»)
- **Formato** in una riga sola; **Sezione** sotto «Categoria e tag» (prima sembrava parte di «Giocatore selezionato»)
- **Testata dell'editor**: se lo spazio non basta, Riunione, Depth chart, Blocca, Note e Ribalta restano solo icona (il nome al passaggio del mouse): il nome dello schema si legge sempre. Sparito il «·» appeso in fondo alla riga sotto
- **Sotto il campo** solo l'essenziale; le altre scorciatoie dietro «? Scorciatoie»
- **Difesa**: le tracce partono dal bordo della lettera, non la coprono più
- **Barra di sinistra**: sotto «Versione» non si vedono più gli schemi in trasparenza
- **Stesso ordine degli schemi** su computer, telefono, stampa e link dei giocatori: se non hai mai riordinato a mano, l'ordine che vedi sul computer diventa quello del playbook appena lo apri; gli schemi nuovi stanno in cima, dal più recente, ovunque

## Versione 0.68 — l'editor: coperture, più schemi insieme, commenti dello staff

- **🛡 Coperture automatiche** (`coperture.js`, schemi di difesa, card «Copertura»): un clic su **C0, C1, C2, 2M, C3, C4, C6** e ogni difensore ha il suo compito: la linea in rush, le zone già disegnate della misura giusta (terzi, metà, quarti, flat, curl, hook), le marcature a uomo sui ricevitori e i back (se manca l'attacco avversario ne mette uno pronto), chi avanza in blitz. Chi prende cosa lo decide la posizione (la scelta con meno strada per tutti) con un occhio al ruolo: i DB in profondità, i corner nelle zone larghe, i LB sotto o in blitz. Poi si ritocca a mano; Ctrl+Z torna a prima. Avvisa se un ricevitore resta libero
- **⇄ Stesso schema da un'altra formazione…** (`altra-formazione.js`, pannello dello schema, Ctrl+K o dalla scelta di più schemi): scegli le formazioni e nascono schemi nuovi con le stesse tracce e gli stessi compiti della linea. Ogni giocatore prende il lavoro di chi ha la stessa sigla, poi dello stesso ruolo nella posizione più vicina; se passa dall'altra parte del pallone la traccia si gira a specchio. Anteprima di ogni schema nuovo, con chi resta senza posto o senza traccia. L'originale non cambia; «Annulla» li toglie
- **☑ Più schemi insieme** (`multipla.js`): Ctrl+clic (⌘+clic) o Maiusc+clic nell'elenco, oppure «☑ Scegli». La barra in alto: «Modifica…» cambia in un colpo categoria, tag (aggiungi o togli), situazioni, sezione, protezione della linea, «Funziona contro», lucchetto; poi «Copia in un altro playbook», «Da un'altra formazione», «Elimina». 📽 li presenta in riunione. Ogni voce parte da «lascia com'è»; tutto si annulla subito dopo. Esc per finire
- **💬 Commenti dello staff** (`commenti.js` + `supabase/commenti.sql`, da eseguire una volta su Supabase): sotto ogni schema un filo di messaggi tra coach (Ctrl+Invio per mandare). Li vedono e scrivono il proprietario e tutto lo staff, anche chi ha solo lettura o proposte; ognuno cancella i suoi, il proprietario tutti. Nell'elenco: 💬 e il numero. Ti firmi con la prima parte dell'email; la cambi da «Ti firmi come…»
- **Modificato da**: ogni salvataggio firma lo schema; in alto «modificato da Coach Luca, 2 ore fa» se non sei stato tu. Nei playbook con lo staff un **pallino arancione** segna gli schemi cambiati da un altro coach dopo l'ultima volta che li hai aperti, e il conteggio dice quante novità ci sono (Ctrl+K → «Segna tutti come visti»)
- **🔎 Ricerca rapida Ctrl+K** (⌘K, `ricerca.js`): da ovunque, schemi (anche col numero di chiamata), comandi (nuovo schema, stampa, riunione, piani, scouting, depth chart, protezioni, coperture…) e playbook; ↑ ↓ e Invio
- **End zone** (`campo-extra.js`, pannello «Partita» → «Distanza dalla meta», 1–20 yarde): linea di meta, end zone con la scritta, linea di fondo e piloni, su computer, telefono e stampa; dentro le 10 yarde sparisce la linea del primo down («& goal»)
- **Frecce di blocco**: dai compiti della linea (zone, down, pull, trap, pass pro, slide…) una freccia breve con la «T» per ogni uomo che blocca, girata a specchio negli schemi ribaltati. Si accendono e spengono dal pannello «Linea»

## Versione 0.67 — scouting: analisi automatica del video

- **🤖 Analizza il video da solo** (`scouting-auto.js`, nello scouting col video caricato sul computer; gratis, tutto nel browser):
  1. **scansione**: il video scorre veloce senza audio e l'app trova ogni snap (giocatori fermi → tutti si muovono insieme), con le soglie adattate a ogni video
  2. **due clic, una volta sola**: un giocatore della difesa e uno dell'attacco sul primo fotogramma (i colori delle maglie); «Mostrami un'altra azione» se non si vede bene
  3. **lettura** del fotogramma prima di ogni snap: prato, giocatori per colore, linea di scrimmage (la direzione del campo la trova da sola), poi **fronte** (uomini sulla linea e al secondo livello, es. 4-3), **safety alte** (0 → di solito Cover 0, 1 → Cover 1/3, 2 → Cover 2/4) e uomini **nel box**; la fiducia di ogni lettura (in giallo quelle da controllare)
  4. **revisione**: miniatura con la lettura disegnata (linea in rosso, secondo livello arancione, safety alte azzurre, larghi viola), ▶ per vedere l'azione, correzioni, down/distanza e zona facoltativi; «✓ Salva» le aggiunge allo scouting. Il lavoro a metà resta: «🤖 Riprendi la revisione»
- Pensata per riprese dall'alto e campo largo (end zone o tribuna alta, come Hudl). Down e distanza dal video non si leggono
- Il report conta anche **safety alte** e **box medio** (frasi e colonna); nello scouting a mano c'è il chip «Safety alte». Il piano partita, se le coperture vere mancano, le stima dalle safety alte per «✨ Suggerisci»

## Versione 0.66 — lavagna d'accesso con PIN e Face ID

- **Lavagna d'accesso** (`blocco.js` + `blocco.css`, computer e telefono): dopo l'animazione di caricamento compare una lavagna con la cornice di legno, uno schema che si disegna a gesso e al centro solo il riquadro della squadra (logo e nome, scritto a gesso). Toccandolo:
  - con un **PIN** su questo dispositivo → tastierino a gesso (sul computer anche dalla tastiera); lo stemma va a sinistra (in verticale: sopra). PIN sbagliato: i pallini «fanno no»; dopo 5 errori si entra solo con email e password (che azzera i tentativi)
  - con **Face ID / Touch ID / Windows Hello** attivo → parte da solo al tocco (passkey del dispositivo, WebAuthn; nessun dato biometrico esce dal telefono); il PIN resta come riserva
  - senza PIN → si entra col tocco, come prima
  - senza sessione → la lavagna dell'ultima squadra entrata su questo dispositivo, poi email e password con l'email già scritta
  - entrando: l'anello ambra si chiude, una freccia di gesso attraversa la lavagna e la cancella, mentre l'app si carica sotto
- **🔒 Accesso** (computer: accanto a «Esci»; telefono: Account → «🔒 PIN e Face ID»): imposta, cambia o togli il PIN (4–6 cifre, ripetuto), attiva o togli Face ID / Touch ID, «🔒 Blocca adesso». Vale solo su questo dispositivo; del PIN si salva solo l'impronta (PBKDF2), mai il numero. Dopo il primo ingresso l'app lo propone una volta
- Il link dei giocatori (sola lettura) non ha la lavagna

## Versione 0.65 — scouting dell'avversario, «Funziona contro», piano che conosce l'avversario

- **🔎 Scouting avversari** (`scouting.js` + `scouting-pc.js`, menu ⋯ del playbook): per ogni avversario uno o più video osservati. Ogni azione della loro difesa si segna a chip: down e distanza (tasti 1–4), zona (campo aperto, red zone, goal line), fronte (più quelli scritti a mano), copertura (Cover 0, 1, 2, 2-Man, 3, 4, 6, non chiara), pressione (nessun blitz, blitz di LB, di DB, tutti dentro), attacco che avevano davanti (2×2, trips, 2 back, empty, pesante), nota. Invio aggiunge; zona, fronte e attacco restano per l'azione dopo
- I video sono record dell'archivio partite con `scout: true` (stessa tabella online, nessuno script nuovo): li compilano anche i co-allenatori con «modifica», funzionano senza rete; le partite giocate non li vedono
- **Video sul computer** (`VideoLocali`, IndexedDB del browser): il file resta su quel computer anche dopo l'analisi, fino a 10 GB in tutto (spazio usato e «Togli» nell'elenco). Ogni azione salva il momento del video: ▶ la rivede; il video resta in vista mentre segni (Spazio, ← → 5 s, Maiusc 1 s). **Link Hudl**: si apre in una finestra accanto e il minuto si scrive a mano
- **Report**: frasi da leggere al volo («3° & lungo: Cover 1 nel 80%, blitz nel 80%»), tabella per situazione (copertura più usata, blitz, fronte), barre delle coperture, tabella per attacco davanti. Clic su una frase o una riga: rivedi in fila le sue azioni (2 s prima, 8 s dopo ognuna)
- **Funziona contro** (`schema.contro`): card nel pannello degli schemi d'attacco e tabella **🎯 Cosa batte cosa** (schemi × coperture, blitz, fronti). Call sheet con lo stile **«Per difesa»** (vs Cover 1, vs Cover 3, vs Blitz…)
- **Piano partita**: «✨ Suggerisci» mette prima gli schemi che battono quello che l'avversario fa in quella situazione (dallo scouting) e che con voi hanno funzionato; nelle righe le sigle delle difese battute, accese se l'avversario le usa; nelle note il riquadro «Dallo scouting» con «Riempi le note dalle tendenze». Dallo scouting: «📋 Piano vs …» o «Crea il piano»

## Versione 0.64 — schemi da un playbook all'altro

- **Avversari dagli altri playbook**: nel menu «Difesa avversaria» (editor e riunione) compaiono anche gli schemi dell'altro lato degli altri tuoi playbook, divisi per playbook («Dal playbook «Scout Rhinos»»): la difesa disegnata a parte si mette davanti alla tua offense senza copiarla
- **Copia in un altro playbook…** (`copia.js`): pannello dello schema o menu ⋯ del playbook. Scegli il playbook di destinazione (tuo, o di un altro coach con «modifica»), gli schemi da spuntare (quello aperto già scelto, «tutti» per lato, ricerca) e la sezione: nessuna, una esistente o una nuova (es. «Difesa Rhinos»). Le copie sono indipendenti; perdono la sezione di partenza, il numero di chiamata se già usato nel nuovo playbook e la protezione (i compiti della linea restano sulle pedine)

## Versione 0.63 — piani partita (attacco)

- **📋 Piani partita** (`piani.js`): menu ⋯ del playbook (anche il nuovo ⋯ accanto al nome del playbook aperto) → «Piani partita…». Un piano per partita (avversario e data), da zero o copiando un piano precedente; sta nel playbook (`pb.piani`), lo modifica il proprietario
- Schermata a tre colonne: **gli schemi d'attacco** (ricerca, categoria, formazione; accanto la riuscita in stagione e «vs» contro questo avversario dalle partite segnate; ✓ se già nel piano), **le sezioni del piano** (Apertura, 1° & 10, 2° & corto/lungo, 3° & corto/medio/lungo, Red zone, Goal line, 2 minuti + sezioni tue): si trascinano gli schemi dentro e si riordinano, ＋ aggiunge alla sezione evidenziata, ✕ toglie, «✨ Suggerisci» riempie la sezione con gli schemi di quella situazione che hanno funzionato di più; **le note sull'avversario** (fronte, coperture, blitz, giocatori da tenere d'occhio, altre note)
- **Stampa dal piano**: in «Cosa stampare» compaiono i piani: il call sheet usa le sezioni del piano come riquadri (nel suo ordine) con le note sull'avversario in testa; wristband, griglia e playbook stampano gli schemi del piano
- **📽 Presenta**: la riunione con gli schemi del piano, sezione per sezione (la sezione è scritta sopra lo schema)

## Versione 0.62 — compiti della linea e protezioni

- **Pannello «Linea»** nell'editor (schemi d'attacco, `linea-pc.js`): una riga per ogni uomo di linea con la **regola** da un elenco (Zone ←/→, Base, Down, Doppio, Combo, Secondo livello, Reach, Pull ←/→, Trap, Kick out, Cut off, Pass pro, Slide ←/→, Man, Check & release, Screen, Altro) e una **nota** libera; «＋ Compito a un altro giocatore» per TE, RB, FB che bloccano. Ctrl+Z annulla
- **Protezioni** con un nome nel playbook (`pb.protezioni`): «Salva come protezione…» trasforma i compiti dello schema in una protezione; negli altri schemi basta sceglierla da «Protezione». Le righe che vengono dalla protezione sono tratteggiate; cambiandone una vale solo per quello schema (↺ torna alla protezione). «Aggiorna «…» con questo schema» e «Gestisci protezioni…» (rinomina, cambia i compiti per ruolo, elimina: i compiti restano scritti negli schemi) cambiano tutti gli schemi che la usano. Le modifica il proprietario
- **Sul campo**: la sigla della regola sotto ogni pedina (Z←, PULL→, S←, MAN…), anche sul telefono, in riunione e in stampa; «Mostra le sigle sul campo» per nasconderle (vale per il dispositivo)
- **Foglio per la OL**: galleria di stampa → «🧱 Linea (OL)»: «Schede» (4 per foglio: mini-schema con le sigle e la tabella dei compiti) o «Tabella» (A4 orizzontale, una riga per schema, una colonna per ogni lineman da sinistra a destra, con la legenda delle sigle). Gli schemi senza compiti escono con le righe vuote
- Dati e regole condivisi in `linea.js` (computer, telefono, stampa)

## Versione 0.61 — depth chart da stampare e riunione sul tablet

- **Depth chart da stampare** (`depth-stampa.js`): galleria di stampa → «👥 Depth chart». Stili: «Un foglio per lato» (Attacco, Difesa e un foglio con le unità degli special teams affiancate), «Attacco e difesa insieme» (A4 orizzontale), «Rosa per numero» (ogni giocatore e dove gioca: titolare in grassetto, riserve con 2ª/3ª). Ruoli divisi per reparto, titolari evidenziati; le caselle vuote restano libere da compilare a mano (con il depth chart vuoto esce un modulo con i ruoli dei tuoi schemi)
- **Riunione sul tablet** (iPad e simili, `riunione.js`): si disegna col dito o con la penna; con la Apple Pencil il dito non disegna più (si può appoggiare la mano) ma sposta ancora le pedine; **due dita** che scorrono a sinistra / destra cambiano schema; barra sempre visibile con pulsanti più grandi; nel riquadro avversari «☐ Scegli più pedine» (tocchi per sceglierle, trascini per spostarle insieme) e «🗑 Togli» al posto di Maiusc e Canc; schermo intero anche su Safari; niente zoom o scorrimento accidentale della pagina

## Versione 0.60 — riunione: schierare la difesa come nell'editor

- Il riquadro «Difesa avversaria» della riunione **si sposta** trascinandolo dal titolo (⠿) e resta dove lo lasci, anche le volte dopo; ✕ o A per chiuderlo
- **Pedine una alla volta**: «Oppure aggiungi una pedina» (E, T, N, DE, W, M, S, B, C, FS, SS, NB; attacco o special teams a seconda dello schema), al loro posto tipico, fino al numero di giocatori del formato
- **Come nell'editor**: clic per sceglierne una, **Maiusc+clic** per più di una, trascinando si muove tutto il gruppo; **frecce** per spostarle di mezza yarda (con Maiusc di un decimo); **Canc** per toglierle; **Esc** o clic sul prato per lasciarle; **Z** annulla (spostamenti, pedine tolte o aggiunte, formazioni caricate, insieme ai disegni). Sempre dalla loro parte della linea: se una arriva alla linea, il gruppo si ferma
- Con pedine scelte le frecce spostano le pedine: per cambiare schema restano PagSu/PagGiù (i telecomandi) o i pulsanti ◀ ▶

## Versione 0.59 — riunione: la difesa in trasparenza

- In riunione, **🛡 Avversari** (tasto **A**): si mette in campo la difesa avversaria (o l'attacco, su uno schema di difesa; la squadra avversaria negli special teams) scegliendo una formazione tua, una pronta o uno schema dell'altro lato. Le pedine compaiono in trasparenza e si **trascinano** sul campo per spiegare come si schierano, sempre dalla loro parte della linea; trascinare una pedina ha la precedenza sulla penna
- Le modifiche valgono solo per la riunione (si lavora su una copia dello schema; tornando sullo schema le ritrovi). Il pallino in «🛡 Avversari •» indica modifiche non salvate: «💾 Tieni nello schema» le salva davvero (chi può modificare; non con lo schema bloccato). «🙈 Nascondi» e «Togli» per la riunione

## Versione 0.58 — modalità riunione (lavagna da proiettore)

- **📽 Riunione** nell'editor (tasto **P**), `riunione.js` + `riunione.css`: schermo intero, sfondo scuro, lo schema più grande possibile con nome, formazione e categoria. Si presentano gli schemi dell'elenco così come li vedi (lato, ricerca, filtri, sezioni), partendo da quello aperto; uscendo, l'editor resta sull'ultimo schema mostrato
- Comandi: ← → (anche PagSu/PagGiù, Invio, Backspace: i telecomandi da presentazione) · Inizio/Fine · Spazio ▶︎ Gioca / ferma · S rallentatore · N note dello schema · G titolari / riserve / ruoli (se c'è il depth chart) · B (o .) schermo nero · F schermo intero · Esc esce
- **Lavagna sopra lo schema**: penna (1), freccia (2), evidenziatore (3), puntatore laser (4, segue il mouse e svanisce); colori Q W E R (giallo, rosso, bianco, azzurro); Z annulla l'ultimo segno, C cancella. I disegni restano su ogni schema finché la riunione è aperta (tornando indietro li ritrovi) e non modificano lo schema
- La barra dei comandi sparisce da sola dopo qualche secondo fermi e torna muovendo il mouse

## Versione 0.57 — depth chart: titolari e riserve

- **Depth chart** (`depth.js`, finestra `depth-pc.js`): menu ⋯ del playbook → «Depth chart…» o il pulsante 👥 nell'editor. Schede Attacco, Difesa e una per ogni unità degli special teams; una riga per ogni posto usato dagli schemi (raggruppati per reparto), colonne Titolare / 2ª linea / 3ª linea. Si scrive «12», «Rossi» o «#12 Rossi»: il giocatore si completa dalla rosa o ci entra se è nuovo. A destra la rosa, con numero e nome correggibili (cambiano ovunque) e dove gioca ognuno. In rosso lo stesso giocatore in due posti dello stesso livello
- Stesso ruolo due volte nello schema (due T, due C…): «T sinistro» e «T destro» secondo la posizione in campo; tre o più: 1°, 2°, 3° da sinistra
- **Sulle pedine** il numero dentro e il cognome sotto, in editor, miniature, telefono e stampa. Pulsante 👥: Titolari / 2ª linea / 3ª linea / Solo ruoli (senza riserva in quel posto resta chi gioca prima). Sul telefono il pulsante 👥 sul campo passa da una vista all'altra. La vista vale per il dispositivo
- Numero e nome scritti a mano su una pedina vincono sempre. «✨ Riempi dai nomi già scritti sulle pedine» costruisce il depth chart da quelli (il più frequente in ogni posto è il titolare); «Fai seguire il depth chart a N pedine» toglie le scritte uguali al titolare, così da lì in poi cambiano col depth chart
- Sta dentro al playbook (`pb.rosa`, `pb.depth`): si salva online e si condivide senza nuovi script. Lo modifica il proprietario; staff e link dei giocatori lo vedono. «Rinomina un ruolo» aggiorna anche i posti del depth chart; i numeri della rosa compaiono tra i giocatori della modalità partita

## Versione 0.56 — cronologia delle versioni di uno schema

- **Cronologia versioni** (`versioni.js`): pannello dello schema → «Cronologia versioni…». A sinistra «Adesso», le versioni 📌 fissate e quelle automatiche divise per giorno; a destra l'anteprima del campo e cosa cambia rispetto ad adesso (giocatori spostati, tracce, nome, note…). «↩︎ Ripristina questa versione» la riporta nell'editor (Ctrl+Z o «Annulla» nell'avviso tornano indietro); prima del ripristino lo stato di adesso resta in cronologia come «Prima del ripristino». Frecce ↑↓ per scorrere le versioni
- Versioni **automatiche**: le crea il database da solo (trigger su `schemi`): com'era lo schema all'inizio di ogni sessione di modifiche, al massimo una ogni 10 minuti, le ultime 50 per schema. Anche uno schema eliminato lascia la sua ultima versione
- Versioni **fissate**: «📌 Fissa questa versione…» con un nome («Prima della partita con i Rhinos»); non si cancellano mai da sole. Si possono rinominare o «sfissare»
- Permessi: le vede tutto lo staff; fissano e ripristinano il proprietario e chi ha «modifica» (con «solo proposte» il ripristino diventa una bozza); le elimina solo il proprietario. Online: `supabase/versioni.sql` (da lanciare una volta)

## Versione 0.55 — difesa: zone su misura, marcatura a uomo, attacco avversario come i tuoi

- **Zone su misura**: selezionando un difensore con una zona compaiono due maniglie gialle sull'ovale, a destra (larghezza) e in alto (altezza): si trascinano per allargare o stringere l'area (Maiusc: a mezze yarde). La misura resta nello schema (`traccia.zona = { rx, ry }`) e si vede anche sul telefono e in stampa
- **Marcatura a uomo** (`uomo.js`): difensore selezionato → «🔗 A uomo» nel menu (tasto U). L'app lo collega da sola al ricevitore avversario più vicino non ancora marcato, con una linea tratteggiata SENZA freccia tra le due pedine (`giocatore.uomo`); clic su un'altra pedina avversaria per cambiare uomo; la linea segue le pedine quando si spostano; Canc o «Togli la marcatura a uomo» la toglie. Una traccia nuova sostituisce la marcatura (un compito alla volta)
- **Attacco (o difesa) avversario come i tuoi giocatori**: Maiusc + clic e il riquadro sul prato selezionano anche le pedine avversarie, da sole o insieme alle tue; il gruppo si trascina o si sposta con le frecce e ognuno resta dalla propria parte della linea di scrimmage; «Stessa profondità» e Canc valgono anche per loro
- **Ruolo e #numero delle pedine avversarie**: clic su una pedina avversaria → nel pannello a destra Ruolo e Numero; con il numero dentro la pedina compare «#88» al posto della lettera (anche telefono e stampa)

## Versione 0.54 — foglio partita di carta (quando il telefono non si può usare)

- Stampa → nuovo tipo **«Foglio partita»** (`foglio-partita.js`): 3 fogli A4 da 32 righe numerate (Chiamata, Yarde, Esito, Gioc. #, Down & dist. di controllo, Note), con campi Avversario / Data / Scrive e la legenda dei codici. Stili: «Con le chiamate» (accanto l'elenco numero → schema, così si scrive solo il numero) o «Solo righe»
- Codici: esito C corsa · P completo · I incompleto · S sack · INT intercetto · F fumble perso · PEN penalità; nella colonna Chiamata «D P25» inizio drive (D L30 loro 30), PUNT, FG OK / FG NO
- A fine partita: Partite e statistiche → **«＋ Aggiungi dal foglio»**: si incolla il foglio trascritto (una riga per azione, es. `12 +5 C #22`, anche col nome dello schema), l'anteprima ricalcola down, distanza e posizione di ogni azione e segna in rosso le righe da correggere (esito o yarde mancanti, drive non iniziato) e in arancione quelle da controllare (numero non nel playbook, down & distanza scritti diversi da quelli ricalcolati, calcio dopo la fine del drive). Salvata, la partita (✍️) entra nel report e nei consigli come quelle segnate dal telefono

## Versione 0.53 — modalità partita: le azioni segnate in gara

- Telefono → playbook → «Partita» → «▶︎ Nuova partita» (avversario, data). Poi «Inizia un drive» da dove parte la palla (propria 20/25/30/35, metà campo… o a mano) (`mobile/gara.js`)
- In alto la situazione grande (2° & 7 · propria 32 · drive 3) e una striscia del campo con la palla e la linea del primo down. Down, distanza e posizione si aggiornano da soli, come la catena degli arbitri: primo down, «& goal», touchdown, palla persa, persa sui down, safety (`partite.js`)
- Si tocca lo schema chiamato: «⭐ Funzionano in questa situazione» (gli schemi riusciti almeno metà delle volte in stagione, con «3/4 · 6,5 yd»), il call sheet della situazione con i migliori in cima, tutti gli altri, oppure la ricerca per numero o nome
- Foglio dell'azione: yarde con un tastierino grande (+/−), esito (Corsa, Completo, Incompleto, Sack, Intercetto, Fumble perso, Penalità) e giocatore che ha portato o ricevuto palla (i #numeri delle pedine, o un altro numero). Mostra prima di segnare cosa succede («Primo down! → 1° & 10 loro 45»)
- Punt / Field goal (segnato o sbagliato) chiudono il drive; un tocco sulla situazione la corregge a mano; «Annulla l'ultima azione»; ogni azione si può correggere o eliminare e la partita si ricalcola da sola
- Funziona senza rete: tutto si salva subito sul telefono e va online appena c'è segnale («☁︎ Salvato online» / «📴 Salvato sul telefono»). Online: `supabase/partite.sql` (le segnano il proprietario e lo staff con «modifica», le legge tutto lo staff, le elimina il proprietario)
- Report di una partita o della stagione (telefono, e computer dal menu ⋯ «Partite e statistiche…»): riuscita, yarde a gioco, primi down, TD, palle perse, big play; corsa/passaggio per down; riuscita per situazione con gli schemi migliori; tabella degli schemi, delle formazioni e dei giocatori; i drive della partita. Riuscita = al 1° down almeno il 40% della distanza, al 2° il 60%, al 3°/4° il primo down (le penalità non contano)

## Versione 0.52 — quiz del playbook per i giocatori

- I giocatori, dal link condiviso (telefono: riga «🎯 Quiz del playbook»; computer: pulsante 🎯), rispondono a 10 domande create da sole dagli schemi (`quiz.js`, `quiz.css`): «Come si chiama questo schema?» (scelta fra 4 nomi, prima quelli della stessa formazione) e «In «Mesh», che cosa fa X?» (la sua traccia è nascosta e compare dopo la risposta). Si sceglie Misto, solo nomi degli schemi o solo route
- Nome, numero e ruolo del giocatore: le domande sulle route partono da quelle del suo ruolo o numero; le domande troppo facili (il nome dello schema contiene la risposta) vanno in fondo
- Le route senza nome (disegnate a mano o importate da Playmaker) vengono riconosciute dalla forma: Fly, Slant, Flat, Hitch, Curl, Comeback, Out, In/Drag, Post, Corner, Wheel. Solo quando la forma è chiara: sulle forme dubbie nessuna domanda. Nomi simili (Drag/In, Fly/Go/Fade…) non compaiono mai insieme tra le risposte
- A fine quiz punteggio, «Da ripassare» e invio del risultato al coach (`supabase/quiz.sql`: tabella `quiz_risultati` e funzione `salva_quiz`, che dal link può solo aggiungere un risultato)
- Coach: menu ⋯ del playbook → «Quiz dei giocatori…»: chi l'ha fatto, quante volte, ultimo e miglior punteggio, gli schemi sbagliati più spesso; «Prova il quiz» (senza salvare) e «Azzera i risultati» (solo il proprietario). Sul telefono la riga «🎯 Quiz dei giocatori»

## Versione 0.51 — il Mister cammina davvero

- La posa della camminata è divisa in pezzi (busto, fianchi, gamba dietro, gamba davanti: `img/mister-cammina-*.webp`) e le gambe oscillano dall'anca in direzioni opposte, con il corpo che sale e scende a ogni passo; verso sinistra si specchia, il logo resta dritto

## Versione 0.50 — il Mister in 3D con i colori della squadra

- Il Mister è un personaggio 3D (immagini in `img/`, fatte con Higgsfield) con quattro pose: cammina, fermo (respira), pensa (mentre risponde), saluta (passandoci sopra o aprendo la chat)
- Polo e cappellino prendono il colore principale del logo della squadra (ricolorati nel browser, con luci e ombre), e il logo della squadra va sullo stemma del cappellino; senza logo, verde campo

## Versione 0.48 — il Mister (assistente in anteprima, senza intelligenza artificiale)

- Un piccolo allenatore cammina in fondo allo schermo, si ferma, si guarda intorno; un clic apre la chat (`assistente.js`). Si accende con 🧢 in fondo alla barra laterale o nella pagina dei playbook: di base è spento
- Disegna le route su richiesta sullo schema aperto: «a X metti una post», «invece della slant mettici una corner», «W e Z slant», «togli la traccia a Y» (riconosce sigle, #numeri e nomi), con un commento sulla route; Ctrl+Z (anche dalla chat vuota) annulla
- Taccuino delle idee («idea: …», 📝) e conversazione ricordati su questo computer, per account: saranno la sua memoria quando avrà il cervello (intelligenza artificiale a pagamento, da decidere)

## Versione 0.46 — libreria di formazioni e schemi pronti

- Pulsante 📚 accanto a «+»: una libreria con 15 schemi d'attacco (Four Verticals, Mesh, Smash, Slant-Flat, Curl-Flat, Stick, Dagger, Y-Cross, Inside Zone, Outside Zone, Power, Bubble screen, RB screen, PA Boot, RPO Zone-Glance), 7 difese (Cover 0 blitz, Cover 1, Cover 2, Tampa 2, Cover 3, Cover 4, Fire zone) e 9 formazioni (`libreria.js`)
- Anteprima di ognuno, filtri per categoria, scelta multipla; «Aggiungi» li mette nel playbook con categoria, tag e una nota che spiega l'idea (con Annulla)
- Adattati al formato del playbook: a 9 senza i tackle, a 7 senza tackle e due ricevitori, nel flag senza linea e senza blocchi (quello che non esiste in un formato non si può scegliere)
- Le formazioni degli schemi aggiunti usano quelle pronte o le tue con lo stesso nome; se mancano, si aggiungono a «Le tue formazioni»

## Versione 0.45 — sezioni (cartelle) degli schemi

- Ogni playbook può avere sezioni sue per attacco, difesa e special teams, es. «Base», «Red zone», «Game plan» (`sezioni.js`, `playbook.sezioni`, `schema.sezione`)
- Elenco: gli schemi sotto il titolo della loro sezione, con il conteggio; clic sul titolo per chiuderla / aprirla (ricordato su questo computer); cercando o filtrando si vedono solo le sezioni con risultati
- «＋ Sezione» sopra l'elenco; sul titolo: doppio clic per rinominare, ⋯ per rinominare, spostare su / giù o eliminare (gli schemi restano, «Senza sezione»), sempre con Annulla
- Uno schema va in una sezione trascinandolo sul titolo o tra i suoi schemi, oppure dal pannello a destra «Sezione» (anche «＋ Nuova sezione…»)
- Stampa del playbook: «Raggruppa» anche per sezione. Telefono: elenco diviso per sezioni
- Corretto: un nome doppio tra il telefono e gli special teams poteva far prendere al campo lungo le misure dello schema sbagliato

## Versione 0.44 — riquadro delle tracce: solo sul campo, anche orizzontale

- Il riquadro delle tracce si muove (e si apre) solo nella colonna centrale, sotto la barra del titolo: non copre più l'elenco degli schemi né il pannello di destra
- Pulsante ⇆ nella sua barra: riquadro orizzontale (route su due righe, azioni accanto) o verticale; la scelta resta ricordata

## Versione 0.43 — riquadro delle tracce trascinabile

- Il riquadro che si apre cliccando un giocatore (albero delle route, blocco, copia/incolla…) si sposta trascinandolo dalla barra in alto e resta dove lo lasci, anche per gli altri giocatori; doppio clic sulla barra: torna accanto al giocatore. Resta sempre dentro la finestra

## Versione 0.42 — nomi al limite: margine di sicurezza

- Stampa: un nome viene rimpicciolito anche quando entra «al pelo» (prova con il carattere +7%): la stampante disegna le lettere un filo più larghe dello schermo, e prima alcuni nomi accanto a bollini larghi (PLAY ACT.) finivano con i «…»

## Versione 0.41 — nomi lunghi che entrano e colori delle formazioni scelti dal coach

- Stampa: se il nome di uno schema è troppo lungo, il carattere si rimpicciolisce da solo finché entra tutto (call sheet, wristband, scout cards, schede del playbook), fino a metà grandezza; niente più «…» sui nomi normali, anche in A3
- Colori delle formazioni scelti dal coach (`colori-formazioni.js`): pallino accanto a ogni formazione nell'elenco «Formazione» e nelle opzioni del call sheet, tavolozza di 14 colori + «Altro…» + «Automatico». Salvati nel playbook (`coloriFormazioni`), li sceglie il proprietario
- I colori automatici restano fissi: scegliere il colore di una formazione non cambia quello delle altre

## Versione 0.40 — call sheet con corsa / pass e colore della formazione

- Call sheet: accanto a ogni schema la categoria in breve (CORSA, PASS, PLAY ACT., SCREEN…) col suo colore, e la riga col colore della formazione (GOLD → oro, RED → rosso…; le altre un colore fisso ciascuna). Si può togliere dalle opzioni
- Galleria di stampa: i fogli mostrano la parte alta della pagina ingrandita (niente più pagine che sembrano vuote) e le misure si calcolano dai millimetri veri (A4/A3), non dal browser

## Versione 0.39 — stampa: galleria dei tipi, stili e anteprima

- La finestra «Stampa» parte da una galleria di 6 tipi, ognuno con l'anteprima vera della prima pagina (fatta con i propri schemi): Wristband · Schemi, Wristband · Lista, Call sheet · Schemi, Call sheet · Lista, Playbook, Scout cards (`stampa-scelta.js`)
- Ogni tipo ha i suoi stili, con miniatura: wristband 12 / 8 / 6 / 4 schemi; liste 24 / 36 / 12 grandi / a colori; call sheet per situazione, per categoria, per formazione e griglia di schemi (con titoli a colori); playbook 1 / 2 / 4 / 6 per pagina e «con appunti»; scout cards 1 o 2 per foglio e «vista dall'altra parte»
- Anteprima grande da sfogliare pagina per pagina, che cambia con le opzioni: è esattamente quello che esce in stampa
- Nuove **Scout cards**: una carta per schema con numero e nome grandi e il campo grandissimo
- Corretto: nella stampa l'ordine delle formazioni (trascina / frecce) non si salvava più dopo l'arrivo del riordino degli schemi

## Versione 0.38 — Special teams

- Terza sezione **Special** accanto ad Attacco e Difesa (computer e telefono; non c'è nei playbook flag) — `speciali.js`
- Unità pronte per 11, 9 e 7 giocatori: Kickoff, Kick return, Punt (spread punt), Punt return, Field goal / PAT, Blocco FG, Onside kick. L'unità è la categoria dello schema (filtri, ricerca e stampa per categoria funzionano già)
- Chi calcia sta sotto la linea, chi riceve sopra. Kickoff, Kick return e Punt return hanno il **campo lungo** (50 yarde oltre la linea, distanze vere)
- Colori: calciatori, protezione, copertura e blocchi, ritorno. Pedine per «Crea da zero» con le sigle tipiche (K, P, H, LS, GU, PP, L1…R5, KR, PR, F1…, V1…)
- Tracce pronte: copertura, contenimento, protezione, calcio lungo/corto, ritorno (centrale, destra, sinistra), blocco, rientra e blocca, rush sul calcio; tasti 1–9 e B sul computer
- Squadra avversaria in trasparenza: su un Kickoff si carica il Kick return, su un Punt il Punt return, ecc.
- ▶︎ Gioca: su Punt e Field goal la palla va dallo snapper al punter / holder
- Stampa: «Tutti gli special teams» e raggruppamento per unità

## Versione 0.37 — spazi sistemati

- Nome del giocatore più vicino alla pedina
- Ricerca e filtri per categoria non si sovrappongono più (la ricerca non si schiaccia e i filtri hanno spazio sopra)

## Versione 0.36 — pedine con numero e nome del giocatore

- Ogni pedina può avere un numero (compare «#12» dentro il cerchio al posto del ruolo) e un nome (scritto sotto); il colore resta quello del ruolo (`pedine.js`)
- Numero e nome stanno nel gruppo della pedina: si muovono con lei (trascinamento, animazione, ribalta)
- Computer: campi Numero e Nome nel pannello «Giocatore selezionato», con suggerimenti dei giocatori già usati (il numero completa il nome e viceversa) e «Usa per tutti i X del playbook» (con Annulla; gli schemi bloccati restano come sono)
- Telefono: il pulsante «Giocatore» apre Ruolo / Numero / Nome, con l'interruttore «Usa in tutti gli schemi con questo ruolo»
- In stampa si vedono; nelle miniature solo il numero

## Versione 0.35 — aggiornamento automatico e logo ancora più visibile

- All'apertura (e quando si torna sulla scheda) l'app controlla `versione.json`: se online c'è una versione nuova si ricarica da sola (una volta), senza bisogno di Ctrl+F5 (`aggiornamento.js`)
- Logo a metà campo: i colori più scuri (viola, blu notte, nero) vengono schiariti di più, e la filigrana è un po' meno trasparente

## Versione 0.34 — tema chiaro e logo più visibile

- Pulsante **☀️ Tema chiaro / 🌙 Tema scuro** nella schermata d'accesso, nella pagina dei playbook e in fondo alla barra laterale (scelta ricordata).
- Telefono: tema Automatico / Chiaro / Scuro nell'account, e un pulsante nella schermata d'accesso.
- Logo a metà campo: si usa una copia adattata al colore del campo (sul campo scuro i colori scuri vengono schiariti,
  sul campo chiaro il contrario), così si vedono anche le parti viola o blu notte. Vale anche sul telefono.

## Versione 0.33 — stampa per categoria e tag

- Finestra di stampa: **Raggruppa** per Nessuno · Formazione · Categoria · Tag (ogni gruppo da una pagina nuova, con l'indice in copertina).
- «Applica dati da file» applica anche categorie e tag, e solo i dati presenti nel file.

## Versione 0.32 — categorie e tag

- Pannello **Categoria e tag**: una categoria per schema (attacco: Corsa, Passaggio, Play action, RPO, Screen, Trick play;
  difesa: Zona, Uomo, Blitz, Contro la corsa, Speciale) e tag liberi (Invio per aggiungerli, suggerimenti da quelli già usati).
- Elenco: filtri per categoria sopra gli schemi; la ricerca trova anche tag e categorie. La categoria compare nella riga e in stampa.
- Sul telefono: categoria e tag nello schema, ricerca per tag.

## Versione 0.31 — avversari in trasparenza

- Nuova sezione **Difesa avversaria** (o **Attacco avversario** negli schemi di difesa) nel pannello: opzionale.
  Si carica una formazione (pronta o tua) o uno schema dell'altro lato del playbook, oppure si aggiungono solo alcune pedine.
- Le pedine avversarie si vedono tenui, si trascinano come le proprie e restano dalla loro parte della linea; clic + Canc per toglierne una.
- Mostra/nascondi, Togli tutti; seguono Ribalta e Annulla; si vedono anche sul telefono, nel link condiviso e in stampa.

## Versione 0.30 — più note insieme

- Note sul campo: **Maiusc+clic**, **riquadro** sul prato e **Ctrl+A** per sceglierne più d'una;
  le note scelte si spostano, si ricolorano e si eliminano insieme.
- Pulsante **🗑 Elimina** rosso e con la scritta (con il numero di note scelte), spento se non c'è niente di scelto.

## Versione 0.29 — note sul campo

- Pulsante **✎ Note** sopra il campo: **Testo**, **Freccia** libera e **Zona** colorata, in 5 colori.
  Con le note aperte il mouse lavora solo sulle note (↖ Sposta per sceglierle e trascinarle, doppio clic per riscrivere un testo, Canc per toglierle).
- Fanno parte dello schema: si vedono sul telefono, nel link condiviso e in stampa; seguono Ribalta e Annulla.

## Versione 0.28 — animazione degli schemi

- Pulsante **▶︎ Gioca** sul campo (o barra spaziatrice): i giocatori si muovono lungo le tracce.
  Prima le motion, poi lo snap (il pallone va al QB), poi tutti partono, ognuno alla velocità del suo compito.
  Le tracce restano tenui sotto. 🐢 per il rallentatore. Clic sul campo o Esc per fermare.
- Anche sul telefono (▶︎ Gioca nello schema) e nel link in sola lettura.

## Versione 0.27 — selezione multipla

- **Maiusc+clic** aggiunge o toglie un giocatore; **trascinando sul prato** un riquadro seleziona chi ci sta dentro; **Ctrl+A** tutti.
- Trascinando uno dei selezionati si sposta il gruppo (nessuno supera la linea); frecce per spostarlo, Canc per toglierlo, Esc per deselezionare.
- Pannello: stessa profondità, togli le tracce, togli dal campo. Tutto con Annulla.

## Versione 0.26 — copia e incolla delle tracce

- Clic su un giocatore → **📋 Copia traccia**; clic su un altro → **📥 Incolla traccia** o **⇋ Incolla specchiata**
  (ribaltata destra/sinistra). Funziona anche tra schemi diversi. Tasti: Ctrl+C, Ctrl+V, Ctrl+Maiusc+V. Con Annulla (Ctrl+Z).
- Regole: alla linea solo blocchi, il movimento del QB solo al QB, attacco su attacco e difesa su difesa, niente blocchi nel flag.
- Anche nell'editor del telefono (foglio «Traccia»).

## Versione 0.25 — riordino degli schemi

- Nell'elenco si cambia l'ordine degli schemi **trascinando** una riga sopra o sotto un'altra
  (linea arancione dove andrà), oppure con **Alt + ↑ / ↓** sullo schema aperto. Con «Annulla».
- L'ordine si salva nel playbook: è lo stesso su computer, telefono, stampa, link condiviso e per i co-allenatori.
- Solo il proprietario del playbook può riordinare; con la ricerca attiva il trascinamento è spento.

## Versione 0.24 — link condiviso dal telefono

- Un link in sola lettura (`?vedi=…`) aperto da un telefono porta da solo alla versione per telefono (`mobile/`).
  Sul computer e sul tablet in orizzontale non cambia niente.

## Versione 0.23 — note in orizzontale

- Il riquadro «Note» del call sheet è una fascia larga quanto il foglio, in fondo all'ultima pagina.
  Se lo spazio è poco la fascia si abbassa (fino a un minimo); se non basta, le note vanno su un foglio a parte.

## Versione 0.22 — note sul call sheet

- Call sheet: riquadro **«Note»** con le righe per scrivere a pennarello (opzione già attiva).
  Riempie lo spazio libero in fondo, o prende le colonne vuote dell'ultimo foglio.
- Call sheet A3 solo testo: 5 colonne, tutto in un foglio con la colonna delle note.

## Versione 0.21 — stampa in A3 e numeri/situazioni da file

- Nella finestra di stampa si sceglie il foglio: **A4** o **A3**. Il playbook in A3 è ingrandito;
  il call sheet in A3 usa il foglio intero (solo testo: tutto in un foglio, scritte grandi). Il wristband resta A4.
- Menu ⋯ del playbook → **Applica numeri e situazioni da file…**: riconosce gli schemi dal nome
  e assegna numero di chiamata e situazioni (con Annulla).

## Versione 0.20 — permessi dei co-allenatori e proposte

- All'invito si sceglie il permesso: **Può modificare**, **Solo proposte** o **Solo lettura**
  (si può cambiare anche dopo, dall'elenco dei co-allenatori).
- Solo proposte: ogni modifica diventa una bozza che vede solo chi la fa; con «Invia proposta» arriva al
  proprietario, che dal pulsante **📥 Proposte** vede prima/dopo e accetta o rifiuta. Anche nuovi schemi ed eliminazioni.
- Solo lettura: il co-allenatore guarda e stampa, senza modificare.
- Le regole sono anche nel database (Supabase): serve lo script `supabase/permessi.sql`.

## Versione 0.19 — invito via mail

- Corretto l'errore «infinite recursion detected in policy» dello script dei co-allenatori:
  i controlli ora stanno in funzioni `security definer` (rilanciare `supabase/coallenatori.sql`).
- Quando inviti un coach gli arriva una mail con il link per entrare; se non ha un account
  il link glielo crea e al primo accesso sceglie la password. Pulsante «Rimanda mail» per gli inviti in attesa.
- Per mandare mail a indirizzi esterni al team Supabase serve un servizio SMTP (gratuito) nelle impostazioni di Supabase.

## Versione 0.18 — co-allenatori

- Menu ⋯ del playbook → **Condividi e co-allenatori…**: il proprietario invita un coach con la sua email.
- Quando quel coach accede con la stessa email, il playbook compare tra i suoi («Condiviso da …»)
  e può creare, modificare ed eliminare gli schemi. Rinominare, eliminare, condividere il playbook
  e gestire gli inviti restano al proprietario. Il co-allenatore può lasciare il playbook.
- Ogni minuto (e quando si torna sulla finestra) l'app scarica le modifiche dello staff;
  aprire uno schema senza toccarlo non lo salva più, così non si sovrascrive il lavoro degli altri.
- Su Supabase serve lo script `supabase/coallenatori.sql`.

## Versione 0.17 — condivisione in sola lettura

- Menu ⋯ del playbook → **Condividi (sola lettura)…**: crea un link da mandare a staff e giocatori.
- Chi apre il link non ha bisogno di un account: vede gli schemi, numeri e situazioni, e può stampare
  playbook, wristband e call sheet, ma non può modificare niente.
- Il coach può copiare il link, crearne uno nuovo (il vecchio smette di funzionare) o disattivarlo.
- Su Supabase serve lo script `supabase/condivisione.sql` (tabella `condivisioni` e funzione `playbook_condiviso`).

## Versione 0.16 — wristband e call sheet

- Nuova sezione **Partita** nel pannello di ogni schema: numero di chiamata
  (con avviso se è già usato) e situazioni (1° & 10, 3° & corto, Red zone, Goal line, 2 minuti, Apertura…).
- **Numera in automatico**: dà un numero agli schemi che non ce l'hanno, nell'ordine del playbook (si può annullare).
- Il numero compare nell'elenco degli schemi (`#7 · GOLD`).
- Nella finestra di stampa si sceglie **Playbook**, **Wristband** o **Call sheet**:
  - Wristband: inserti 12 × 7 cm da ritagliare, 12 schemi con mini-disegno o 24 solo testo, da 1 a 10 copie.
  - Call sheet: A4 orizzontale con un riquadro per situazione, mini-schemi facoltativi,
    «Altri schemi» per quelli senza situazione; continua sulla pagina dopo se serve.

## Versione 0.15 — rinomina un ruolo
- Menu ⋯ del playbook → «Rinomina un ruolo…»: cambia una sigla (es. H → RB) in tutti gli schemi del playbook e nelle formazioni salvate dello stesso formato, con anteprima e Annulla

## Versione 0.14 — stampa divisa per formazioni
- «Dividi per formazioni»: gli schemi vengono raggruppati per formazione, ognuna da una pagina nuova
- Ordine delle formazioni scelto dal coach (trascina o frecce), ricordato per ogni playbook
- Opzione «Formazione vuota» come prima scheda di ogni gruppo; indice in copertina diviso per formazione

## Versione 0.13 — importa ed esporta
- Pulsante «Importa» nella pagina dei playbook; «Esporta» nel menu ⋯ di ogni playbook (file .playbook.json)
- Tracce con motion iniziale + route (come nei jet) e rami di opzione tratteggiati (es. hitch o seam)
- La stampa segue l'ordine del playbook

## Versione 0.12 — più playbook
- Pagina «I tuoi playbook» dopo il login: schede con anteprima, tipo, numero di schemi e data; filtri Tutti / Tackle / Flag
- Nuovo playbook: nome, Tackle (11, 9 o 7 giocatori) o Flag (5); il formato è del playbook e vale per tutti i suoi schemi
- Menu ⋯: rinomina, duplica (con tutti gli schemi), elimina (con Annulla)
- La stampa riguarda il playbook aperto; gli schemi di prima finiscono in automatico in un playbook
- Tabella `playbook` su Supabase

## Versione 0.11 — formati e regole
- Formato dello schema: 11, 9, 7 o Flag 5 (il nuovo schema parte dall'ultimo usato)
- Attacco obbligatorio: a 11 almeno 1 C, 2 G, 2 T; a 9 e 7 almeno 1 C e 2 G; nel flag 1 C e niente G/T; un solo centro
- Tavolozza con lista di controllo e pedine spente quando le regole non le permettono
- Nel flag il centro ha l'albero delle route e non esistono blocchi
- Formazioni pronte anche per 9, 7 e Flag 5 (attacco e difesa); «Le tue formazioni» separate per formato

## Versione 0.10 — le tue formazioni
- Con «Crea da zero» e 11 giocatori in campo si salva la formazione con un nome
- Le formazioni salvate sono solo del coach (account) e compaiono in «Le tue formazioni» in ogni nuovo schema
- Eliminabili (con Annulla); sincronizzate online nella tabella `formazioni`

## Versione 0.9.1
- Interruttore «Linea morbida» rifatto in stile iPhone: forma a pillola, pallino fino in fondo, scatto animato anche con il tasto C

## Versione 0.9 — stampa / PDF e linee morbide
- Pulsante Stampa (o Ctrl+P): schema aperto, attacco, difesa o tutto il playbook
- 1, 2, 4 o 6 schemi per pagina A4, campo chiaro (meno inchiostro) o scuro
- Copertina con logo, nome squadra e indice; logo e numero di pagina su ogni foglio; note degli schemi
- Si salva in PDF dalla finestra di stampa del browser («Salva come PDF»): campi vettoriali, nitidi
- Linea morbida (curva) per ogni traccia: tasto C, interruttore nel pannello o voce nel menu; anche durante il disegno a mano

## Versione 0.8.2
- QB: drop 3, 5, 7 passi e rollout destra/sinistra pronti (tasti 1–5), con animazione
- Il movimento del QB finisce con un puntino invece della freccia

## Versione 0.8.1
- QB: niente albero delle route, solo il movimento disegnato a mano (con la freccia)

## Versione 0.8 — regola della linea di scrimmage
- L'attacco non supera mai la linea, la difesa non la supera mai dall'altra parte (mouse, frecce, pedine, profondità)
- Se un giocatore ci prova si ferma sulla linea e la linea si illumina
- Profondità: si scrivono solo le yarde (attacco sempre dietro, difesa sempre oltre)
- Gli schemi vecchi con giocatori oltre la linea vengono rimessi in regola all'apertura

## Versione 0.7 — ritocchi da allenatore
- Profondità del giocatore modificabile: scrivi le yarde e scegli dietro/oltre la linea
- Il pallone compare solo quando c'è il centro (C), con animazione, e lo segue
- Uomini di linea (C, G, T): niente albero delle route, solo blocco dritto o disegnato a mano con la T finale

## Versione 0.6 — formazioni da zero e lucchetto
- Un nuovo schema parte dal campo vuoto: si sceglie una formazione pronta oppure «Crea da zero»
- Tavolozza con le pedine da trascinare in campo (clic = posizione tipica), massimo 11 giocatori
- Togli un giocatore dal menu, dal pannello o con Canc
- Lucchetto (tasto L) con animazione: a schema bloccato il campo non si modifica più

## Versione 0.5 — tracce
- Clic su un giocatore: menu con l'albero delle route (1-Flat … 9-Fly), disegnate in automatico con animazione
- Blocco (B), disegno a mano (T: clic per i punti, Maiusc dritto/45°, doppio clic o Invio per finire)
- Difesa: blitz e zone (flat, hook/curl, centrale, terzo profondo, metà profonda)
- Tipi di linea: route, blocco, motion (ondulata), opzione (tratteggiata), blitz, zona, uomo
- Punti correggibili trascinando le maniglie; la traccia segue il giocatore e si ribalta con lo schema
- Tasti 1–9 sul giocatore selezionato, Canc per rimuovere la traccia

## Versione 0.4 — account e squadra
- Animazione iniziale e accesso con email e password (registrazione, password dimenticata)
- Ogni allenatore ha il suo account: gli schemi si salvano online (Supabase) e sul computer, anche offline
- Nome e logo della squadra (PNG, JPG o PDF: bordi e sfondo bianco tolti in automatico)
- Logo sempre visibile in alto a sinistra e come filigrana sul campo (servirà per le stampe)
- Animazioni: lo stemma "saluta" a ogni salvataggio, anello durante la sincronizzazione, giocatori che entrano in campo

## Attivare gli account (Supabase)
1. Crea un progetto gratuito su supabase.com
2. SQL Editor → incolla `supabase/setup.sql` → Run
3. Authentication → URL Configuration → Site URL: `https://tommisermi06.github.io/playbook/`
4. Copia Project URL e chiave anon/publishable in `config.js`
Senza questi dati l'app funziona in "modalità locale" (solo su questo computer).

## Versione 0.3 — nuovo aspetto
- Tema scuro «campo di notte» con accento ambra e icona nuova
- Giocatori colorati per ruolo (linea, QB, back, ricevitori / linea difensiva, linebacker, secondaria) con legenda
- Campo con strisce, distanze dalla linea su entrambi i lati, primo down tratteggiato
- Barra degli strumenti con Ribalta (tasto R), Annulla e Ripeti

## Versione 0.2 — per computer
- Layout a tre colonne: elenco schemi con ricerca, campo grande, pannello dettagli
- Clic per selezionare un giocatore, trascina per spostarlo (Maiusc = aggancio alla mezza yarda)
- Frecce per spostare il selezionato di mezza yarda (Maiusc = 2 yarde)
- Annulla / Ripeti (Ctrl/⌘+Z, Ctrl/⌘+Maiusc+Z), N = nuovo schema, Ctrl/⌘+D = duplica
- Ruolo del giocatore modificabile e profondità rispetto alla linea
- Distanze dalla linea scritte a bordo campo

## Versione 0.1
- Campo con yarde, hash mark, linea di scrimmage e primo down
- Giocatori trascinabili col dito (iPhone/iPad) o col mouse
- Formazioni di partenza: Pro I, Shotgun 2x2, Trips, Pistol / 4-3, 3-4, Nickel
- Schemi salvati sul dispositivo, divisi tra Attacco e Difesa, con note
- Duplica ed elimina (con Annulla), modalità chiara e scura

## File
- `index.html` — struttura delle due schermate
- `style.css` — stile iOS
- `formazioni.js` — posizioni di partenza (in yarde)
- `regole.js` — formati (11, 9, 7, Flag 5), giocatori obbligatori, formazioni pronte per 9/7/flag
- `config.js` — dati del progetto Supabase
- `cloud.js` — account, profilo squadra e schemi online
- `dati.js` — copia locale degli schemi e sincronizzazione
- `squadra.js` — nome e logo della squadra (anche da PDF)
- `accesso.js` — animazione iniziale e login
- `tracce.js` — albero delle route, disegno e animazione delle tracce
- `costruttore.js` — «Crea da zero»: tavolozza delle pedine
- `lucchetto.js` — blocco e sblocco dello schema
- `stampa.js` — stampa e PDF del playbook
- `playbook.js` — più playbook (Tackle/Flag), pagina «I tuoi playbook»
- `supabase/setup.sql` — tabelle e regole di sicurezza
- `quiz.js`, `quiz.css` — quiz del playbook per i giocatori e risultati per lo staff (computer e telefono)
- `supabase/quiz.sql` — risultati del quiz (da lanciare una volta nell'SQL Editor)
- `partite.js`, `partite.css` — partite segnate in gara: catena down/distanza, statistiche, consigli, report; `mobile/gara.js` la gara dal telefono; `partite-pc.js` il report sul computer
- `supabase/partite.sql` — partite online (da lanciare una volta nell'SQL Editor)
- `supabase/versioni.sql` — cronologia degli schemi: tabella `schemi_versioni` e trigger che salva la versione precedente (da lanciare una volta)
- `foglio-partita.js` — foglio partita da stampare e «Aggiungi dal foglio» (dal testo alla partita)
- `uomo.js` — marcatura a uomo: collega un difensore alla pedina avversaria che marca
- `depth-stampa.js` — depth chart da stampare (galleria di stampa)
- `linea.js` — compiti di blocco della linea: regole, protezioni, sigle sotto le pedine (computer, telefono, stampa)
- `linea-pc.js` — pannello «Linea» dell'editor, finestra «Protezioni» e foglio della OL da stampare
- `piani.js` — piani partita: sezioni per situazione, suggerimenti dalle partite, note sull'avversario, stampa e riunione dal piano
- `copia.js` — copia di schemi in un altro playbook
- `scouting.js` — scouting dell'avversario: difese, tendenze, video sul computer (VideoLocali)
- `scouting-pc.js` — finestra dello scouting, «Funziona contro» e tabella «Cosa batte cosa»
- `blocco.js` / `blocco.css` — lavagna d'accesso: PIN e Face ID / Touch ID su questo dispositivo (computer e telefono)
- `scouting-auto.js` — analisi automatica del video dello scouting: snap, lettura dello schieramento, revisione
- `riunione.js` / `riunione.css` — modalità riunione: schermo intero per il proiettore con lavagna e puntatore laser
- `depth.js` — depth chart: rosa, posti delle pedine, chi va su ogni pedina e vista titolari/riserve (computer, telefono, stampa)
- `depth-pc.js` — finestra del depth chart sul computer e pulsante 👥 nell'editor
- `versioni.js` — cronologia delle versioni di uno schema: anteprima, differenze, ripristino, versioni fissate
- `lib/` — librerie Supabase e pdf.js (incluse, senza CDN)
- `app.js` — disegno del campo, trascinamento, schermate
