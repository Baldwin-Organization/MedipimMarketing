# Medipim Marketing Machine

Lokaal prototype van een marketing- en communicatieplanner voor Medipim: social posts,
e-mailings, calls, beurzen/conferenties, betalende campagnes en PR in vakmedia in één
kalender, met budgetopvolging en to do's die automatisch naar voren schuiven als ze over
datum zijn.

De interface is tweetalig (Nederlands en Engels, te wisselen onderaan de zijbalk) en volgt het
[Medipim design system](https://github.com/Baldwin-Organization/medipim-design-system)
(tokens, kleuren, IBM Plex-typografie, Material Symbols Rounded 300).

## Functies

- **Kalender** als jaar- of kwartaaloverzicht (minikalender en items per maand), per maand,
  per week of als lijst met elke dag onder elkaar (per week gegroepeerd, lege dagen inbegrepen),
  met kleuren per type en filters op type,
  kanaal, eigenaar, thema, doelgroep, type product en land of markt.
- **Verrijking** van elk item met doelgroep (groothandels, producenten, apothekers,
  ziekenhuizen), type product (geneesmiddelen, medicinale cannabis, cosmetica, voeding &
  supplementen, baby) en landen. België, Frankrijk, Duitsland, VK, Luxemburg, Oostenrijk,
  Spanje, VS en Australië zijn bestaande markten (`EXISTING_MARKETS` in
  `src/data/dimensions.ts`); elk ander land is een nieuwe markt. Canada, Nederland, Italië en Polen
  zijn de nieuwe markten die we verkennen (`EXPLORE_MARKETS`); marketing richt zich alleen op de
  bestaande markten en deze vier.
- **Talen** per item (Nederlands, Frans, Duits, Engels, Spaans, Italiaans). Kies je een
  bestaande markt, dan komen haar talen er automatisch bij (België: Nederlands en Frans);
  `COUNTRY_LANGUAGES` in `src/data/dimensions.ts`.
- **To do's per taal of land**: standaardstappen die per taal verschillen (copy, visuals,
  advertentieteksten, testmails) komen één keer per taal van het item, stappen per land
  (targeting, verzendlijst) één keer per land. Elke to do toont zijn taal of land
  ("Copy schrijven · Frans"). Voeg je later een taal of land toe, dan vult een knop in het
  itemformulier de ontbrekende to do's aan (`per` in `src/data/templates.ts`, `scopeTodos` in
  `src/data/schedule.ts`).
- **Maken en verdelen**: het maken van content staat los van het verdelen ervan. Schrijven,
  ontwerpen en laten goedkeuren gebeurt in de productieweek, twee weken voor de publicatie;
  inplannen, versturen en advertenties starten in de dagen ervoor. Elke standaardstap heeft
  zo'n fase (`phase` in `src/data/templates.ts`, met `PRODUCTION_LEAD` = 14 dagen) en toont
  die als label "Maken" of "Verdelen". Een stap die op een zaterdag of zondag zou vallen,
  schuift naar de vrijdag ervoor, een stap op een Belgische feestdag naar de werkdag ervoor
  (`HOLIDAYS` in `src/data/dates.ts`). Het dashboard toont per persoon wat er deze week gemaakt
  moet worden (in het weekend: volgende week).
- **Wie doet wat**: elke to-do krijgt een eigenaar volgens de rollen in `src/data/team.ts`:
  Nele schrijft teksten en mailings, Kjell maakt visuals en video, Ioana plant in en doet de
  advertenties, Maarten doet de outbound-data en zijn eigen LinkedIn-profiel. Goedkeuring
  volgt het vier-ogenprincipe: Maarten keurt goed wat Nele schrijft, Nele keurt Maartens eigen
  posts goed. Een eigenaar die iemand koos, blijft staan; per to-do pas je die aan in het
  itemformulier. De logistiek van beurzen heeft nog geen vaste eigenaar.
- **Klaar voor Jira**: elke to do kan een Jira-ticket hebben (`jira` op `Todo`: sleutel, link,
  status en statuscategorie). Het ticketnummer vul je nu zelf in bij de to do. De brug naar
  Jira komt later: die maakt per to do een ticket aan en koppelt de status terug via
  `applyJiraStatus`; een status in de categorie "done" vinkt de to do af, elke andere zet hem
  weer open. Jira is dan leidend voor de status.
- **Drag-and-drop**: versleep items en to do's naar een andere dag. Verplaats je een item,
  dan schuiven de gekoppelde open to do's mee met dezelfde offset.
- **Naar voren schuiven**: open to do's die over datum zijn, staan op vandaag met een badge
  "x dagen te laat". De oorspronkelijke vervaldatum blijft bewaard.
- **Vandaag / Deze week**-paneel bovenaan de kalender, per urgentie (te laat, vandaag, deze week).
- **Dashboard** met wat eraan komt (14 dagen), wat te laat is en de komende beurzen.
- **Itemformulier** met to do's; nieuwe items krijgen standaard-to do's per type
  (bv. "Stand boeken" 8 weken voor een beurs, "Visual maken" 5 dagen voor een post).
  Een bestaand item zonder to do's kan die standaardlijst achteraf krijgen.
- **Beurzen en conferenties** als horizontaal scrollbare tijdlijn over alle komende maanden,
  met filters op deelname, land of markt, type product, doelgroep, soort, status en eigenaar,
  en een voorbereidingschecklist per event.
- **Deelname per event**, met kleurcode op de tijdlijn, de eventkaarten, het dashboard en in de
  kalender: we gaan als exposant (groen), als bezoeker (blauw), we gaan niet maar draaien wel
  campagnes (koraal), we gaan niet en doen niets (grijs), of nog te beslissen (gestippeld).
  De legende boven de tijdlijn telt per keuze en werkt ook als filter.
- **Campagnes**: betalende advertenties op LinkedIn Ads, Google Ads en ChatGPT Ads, met
  looptijd (start- en einddatum), budget en standaard-to do's (doel en KPI, visuals,
  targeting, tussentijdse evaluatie, rapportering). Gegroepeerd als lopend, komend en
  afgelopen, filterbaar per kanaal.
- **PR & vakmedia**: advertenties, advertorials, persberichten, interviews, vakartikels en
  opiniestukken, met het medium (titel) en de publicatiedatum, per maand gegroepeerd. De
  startinhoud plant zes plaatsingen (campagne "Vakmedia 2027") die samen het volledige
  vakmediabudget besteden: twee per land rond de beurs met een stand. Frankrijk rond
  PharmagoraPlus (Le Moniteur des pharmacies, Pharmaceutiques), Duitsland rond Expopharm
  (Pharmazeutische Zeitung, Pharma Relations), het VK rond The Pharmacy Show
  (Chemist+Druggist, pharmaphorum). Voor Le Moniteur en C+D is het bedrag een schatting tot
  de offerte binnen is; die aanvraag staat als to do bij Nele.
- **Content**: wat we willen delen, los van kanaal en datum. De contentmix bestaat uit
  pijlers met een streefaandeel (startvoorstel: product & platform 25%, data & expertise 25%,
  klanten & cases 20%, sector & events 20%, team & cultuur 10%), naast het aandeel dat gepland
  en gedeeld is, per jaar of over alles. Pijlers (naam, omschrijving, streefaandeel) pas je aan
  via "Pijlers bewerken". Elk contentstuk heeft een pijler, formaat (post, artikel, klantcase,
  video, infographic, whitepaper, webinar, nieuwsbrief), status (idee, in productie, klaar om te
  delen, gedeeld), geplande maand, doelgroep en eigenaar, en staat op een bord per status.
  "Inplannen in de kalender" maakt een post of mailing aan die naar het stuk verwijst; bij elk
  kalenderitem kun je ook zelf een contentstuk kiezen. Een stuk kan een terugkerende reeks
  zijn (bv. "Een vraag die sales vaak krijgt", één vraag per post); het telt als één stuk in de
  mix. De startinhoud bevat 28 ideeën, waaronder de ideeën van het team van november 2026.
- **Budget**: per jaar een budget per budgetpost (beurzen als exposant, beurzen als bezoeker,
  e-mailmarketing, LinkedIn, Google Ads, vakmedia en gezamenlijke campagnes, lidmaatschappen,
  sectorpartnerschappen en sponsoring, ChatGPT Ads, servicekost marketingbureau, reserve); de
  posten staan standaard ingeklapt, tegenover het geplande en werkelijk bestede bedrag van de items (elk
  item heeft de velden "Gepland" en "Werkelijk besteed", excl. btw). Een item valt automatisch
  onder een post volgens soort, kanaal en deelname (`autoBudgetLine` in `src/data/budget.ts`);
  in het formulier kun je een andere post kiezen. Bedragen die onder geen post vallen, staan
  apart als "Niet toegewezen". Met opsplitsing per kwartaal, doelgroep en markt (bestaand of
  nieuw) en de grootste posten. Kosten tellen in het jaar en kwartaal van de startdatum. Het
  budget 2027 (€ 189.294, waarvan € 10.729 servicekost voor het marketingbureau: 10% van het totaal zonder de beurzen, dus geen bedrag bovenop) zit in de startinhoud. Eerst was de servicekost 10% van het volledige totaal (€ 18.929); het verschil van € 8.200 ging evenredig naar e-mail, LinkedIn, Google, vakmedia, lidmaatschappen en ChatGPT (`agencyWithoutFairs` in `src/data/seed-budget.ts`). Daarvoor ging al € 7.350 van e-mail naar Google Ads. De servicekost staat als gepland item "Servicekost marketingbureau 2027" (kanaal Marketingbureau) onder zijn post. Elke LinkedIn-post krijgt een betaalde boost van € 125 (`LINKEDIN_BOOST` in `src/data/budget.ts`; voor Maartens profiel als Thought Leader Ad): een nieuwe social post start met dat bedrag, en de seed-update zet het op alle posts die nog niet klaar zijn en nog geen bedrag hebben. Met de 64 posts van 2027 en de LinkedIn Ads-golven komt de LinkedIn-post op € 16.000 van de € 16.373. Bij elk item in de budgettabel staan de
  doelgroepen en landen; een item zonder land valt op, want zijn kosten tellen voor geen enkel
  land. De kaart "Budget per land tegenover omzet en potentieel" toont eerst de actieve markten, dan
  de te verkennen landen, en zet per land het geplande en bestede bedrag naast de omzet van vorig
  jaar en de omzettarget van het gekozen jaar, met de groei en marketing als aandeel van de
  target. Kosten van items die alleen andere landen raken (zoals GIRP in Sofia) tellen onder
  "Internationaal of geen land". Omzet en target vul je daar per land in (`MarketRevenue`, één record per jaar en land).
  De omzet 2024–2026 en de targets 2027–2029 van het budgetoverzicht van november 2026 zitten in
  de startinhoud. Naast elk land staat zijn potentieel en welk % daarvan de omzet en de target
  halen (`src/data/potential.ts`): aantal apotheken × potentieel per apotheek, afgeleid van
  België (omzet ÷ apotheken ÷ 90%) en geïndexeerd zoals de targets. Apotheekcijfers: SIRIUS
  Insight (BE, jan 2026), Ordre des pharmaciens (FR, jan 2026), ABDA (DE, sep 2026), Christie &
  Co (GB, mrt 2026), Pharmacy Guild (AU, jun 2025), NCPA/IQVIA (US, jul 2026), NAPRA (CA, jan 2026: 10.152
  openbare apotheken plus de 1.920 in Québec die NAPRA apart vermeldt), PGEU country
  profiles (overige, 2025); Tsjechië nog uit de analyse van 2023.
  De beslissing bij een beurs bepaalt een ingeschat bedrag (`eventEstimate` in
  `src/data/budget.ts`): als exposant € 20.000 in Europa en € 30.000 daarbuiten; als bezoeker
  ticket, reis, hotel en dagvergoeding voor twee personen, volgens regio, soort event en duur
  (in België alleen ticket en € 50 trein of parking per persoon; bekende ticketprijzen per event,
  zoals Cann-Reg 2027 aan € 1.100 en Vital Annual Conference aan € 3.600, gaan voor);
  "campagne" € 2.500 LinkedIn-advertenties. Wie de beslissing wijzigt, krijgt het nieuwe bedrag,
  tenzij iemand het bedrag zelf aanpaste. Naar World Health Expo Dubai, Cann-Reg 2027, de
  Global Cannabis Regulatory Summit en ICBC Berlin gaat Medipim niet: geen gepland bedrag en geen
  posts of voorbereiding (wat al gedaan of betaald is, blijft). Op de APP Conference en Pharmacy Connect gaat Medipim op kosten
  van de distributeur in Australië: ook budgetneutraal (€ 0), als bezoeker tenzij er al voor een
  stand gekozen was.
- **Impact**: wat de acties opleveren, voor een gekozen periode (standaard vanaf 1 november
  2026). Uit Teamleader de deals die in die periode zijn aangemaakt, per fase van de Sales
  Pipeline (zo zie je ook de geplande demo's), per bron en per week, met een waarschuwing
  voor deals zonder bron. Uit Google Search Console klikken, vertoningen, doorklikratio en
  gemiddelde positie, met de zoekopdrachten en hoe hun positie veranderde. Uit Google
  Analytics sessies, gebruikers en conversies, per kanaal, land en landingspagina. Uit Google
  Ads, via de koppeling met GA4, kosten, klikken, vertoningen en kosten per klik, met per
  campagne de sessies en conversies die ze opleverde. Alles
  tegenover de periode ervoor. Onder de grafieken per dag staan de mails, campagnes,
  beurzen, PR en calls uit de planner op hun startdag. De cijfers komen van de server
  (`server/`), zodat geen sleutel in de browser komt.
- **CRM Prospects**: de contacten met een e-mailadres uit de CRM van CRM-business-medimapper,
  enkel groothandels, producenten en apotheeksoftware (geen ziekenhuizen of agentschappen).
  Een filter bestaat uit voorwaarden op doelgroep, soort organisatie (wat de organisatie over
  al haar CRM-records is: enkel groothandel, enkel producent, groothandel + producent, ...), land, markt, prioriteit, segment, rol,
  soort contact, e-mailcontrole en herkomst ("is" of "is niet"; waarden binnen een voorwaarde
  zijn "of", voorwaarden onderling "en"), plus een zoekterm. Filters bewaar je met een naam
  (lokaal, zoals de rest). "Exporteren naar Excel" geeft één rij per uniek adres, prioriteit A
  eerst, met voor- en achternaam apart, klaar voor de nieuwsbrieftool. Organisaties die bezwaar
  maakten tegen prospectie komen er niet in; een nieuw filter laat adressen weg die niet op de
  bronpagina gevonden werden. De server leest de CRM-database alleen (`server/crm.mjs`).
- **Lokale opslag** in IndexedDB. De site toont het plan, de aanpak, de beslissingen en de
  strategie; de uitvoering loopt via de AI-agents van het team en Jira, dus er zijn geen knoppen
  om gegevens te exporteren of te importeren. Donkere modus.
- **Twee talen**: NL/EN-schakelaar onderaan de zijbalk; de keuze wordt in de browser
  onthouden. Alle interfacetekst, kanalen, statussen, doelgroepen, producttypes,
  standaard-to do's, landnamen, datums en bedragen volgen de taal. Ook de inhoud is
  tweetalig: elk item heeft een titel, beschrijving, locatie en thema in het Nederlands en
  het Engels (in het formulier: de velden bovenaan in de gekozen taal, de andere taal onder
  "Engelse versie" / "Dutch version"), en to do's bewerk je in de gekozen taal. Een leeg veld
  toont de tekst uit de andere taal. De volledige startinhoud is vertaald.

## Aan de slag

Vereist Node.js 20 of nieuwer.

```bash
npm install
npm run dev        # http://localhost:5173
```

Bij de eerste start vult de app zichzelf met de eventkalender 2027: 56 internationale
beurzen en congressen (november 2026 tot november 2027, plus CPHI Frankfurt), als idee,
zonder eigenaar en zonder to do's. Bij PharmagoraPlus, Expopharm en The Pharmacy Show
(Birmingham) staat Medipim als exposant, bij GIRP PharmaConnect (Sofia), Infarma (Barcelona) en
Vital Annual Conference (Québec City) als bezoeker, en bij APP (Gold Coast) en Pharmacy Connect
budgetneutraal als bezoeker (status gepland). World Health Expo Dubai, Cann-Reg 2027, de Global
Cannabis Regulatory Summit en ICBC Berlin staan op "we gaan niet"; de andere events zijn nog te
beslissen. Een browser met oudere startinhoud krijgt die markeringen en de Engelse vertalingen eenmalig bij het opstarten (`SEED_UPDATES` in
`src/data/seed.ts`; de Engelse teksten staan in `src/data/seed-en.ts`). Elk event is verrijkt met doelgroep, type product en
het land uit de locatie; de relevantie voor Medipim staat in de beschrijving. Events met een onbevestigde datum staan op een voorlopige dag en dragen
"(datum te bevestigen)" in de titel.

Daarnaast bevat de startinhoud de communicatie rond de nieuwe UX van het Belgische platform
(thema "Nieuwe UX Belgisch platform"): de LinkedIn-post van Maarten, die op 23 november 2026 uitging,
een LinkedIn-post vanuit de Medipim-pagina op 15 december en een nieuwsbrief aan de
Belgische apothekers op vrijdag 18 december om 9:00, met to do's. Die drie items verwijzen naar het
contentstuk "Lancering nieuwe UX Belgisch platform".

De publicaties starten in de week van 14 december 2026, de voorbereiding een productieweek
eerder, vanaf maandag 30 november: geen to do valt vroeger. De Google-retargeting (alle negen
markten) wordt begin december opgezet en gaat live op maandag 7 december. Alle Google-campagnes
pauzeren van 24 december tot en met 3 januari (`decemberStart` en `googleFromDecember` in
`src/data/seed.ts`). Elke Google-campagne is één item van 7 december 2026 tot eind 2027 met
budgetjaar 2027 (`budgetYear`), zodat ook de kosten van december in 2027 tellen; de retargeting
heeft de opzet-to-do's en een eerste plafond van € 4.000. Daarnaast volgt Google Ads het voorstel dat op 3 december 2026 werd nagelezen
(thema "Google Ads 2027: zoekcampagnes FR, DE, AT, UK", `src/data/seed-google.ts`): een
zoekcampagne per land (Frankrijk € 5.500, Duitsland € 4.500, Oostenrijk
€ 2.000, VK € 4.500), elk met advertentiegroepen voor fabrikanten en merken, groothandels en
software en API, een merkcampagne op [medipim] in de negen markten (€ 600) en een
opstart-item met de stappen van december tot de evaluatie eind maart. Ze starten op maandag
7 december 2026 op het budget van 2027; de voorbereiding (Keyword Planner, beleidscheck, review,
gepauzeerd bouwen) ligt op 4 december. De € 5.217 die vrij blijft
op de Google-post wordt eind maart herverdeeld. Ze vervangen de twee zoekcampagnes per doelgroep
van eerder (€ 4.350 en € 3.000); een browser met oudere startinhoud krijgt dat eenmalig. De wekelijkse posts op de
Medipim-pagina beginnen op 15 december. De drie vervolgposts over de nieuwe UX (rondleiding, drie
dingen die je misschien nog niet zag, vraag van sales) staan als idee zonder datum. Een browser
met oudere startinhoud verschuift eenmalig mee, behalve items die iemand al verplaatste.

Het budget 2027, de vijf contentpijlers en de 28 contentideeën staan in
`src/data/seed-content.ts`. Een browser met oudere startinhoud krijgt ze eenmalig bij het
opstarten, enkel voor wat nog leeg is (het budget als er voor 2027 nog niets is ingevuld, de
pijlers en ideeën als er nog geen pijlers zijn). De ideeën van het team kwamen later en worden
apart toegevoegd; bestaande startideeën die erop lijken, worden enkel bijgewerkt als niemand ze
al aanpaste.

Tien wekelijkse posts in 2027 komen uit de Medipim Academy, korte video's en handleidingen voor
Belgische apothekers (thema "Medipim Academy", `ACADEMY_CONTENT` in `src/data/seed-content.ts`).
Ze vervingen algemenere posts op dezelfde dinsdag en binnen dezelfde pijler. Een browser met
oudere startinhoud krijgt de nieuwe tekst eenmalig, enkel voor stukken en posts die nog de oude
tekst hebben.

De outbound naar groothandels en labo's in Europa (thema "Outbound Europa: groothandels en
labo's", `src/data/seed-outbound.ts`) volgt de CRM-databank in CRM-business-medimapper en heeft
als doel demo's van Medipim. Er zijn drie golven, alleen in de actieve en te verkennen markten:
nationale groothandels (GIRP) in januari, ketens in maart en labo's in oktober (na de
najaarsbeurzen). De golf naar landen zonder vereniging (Zwitserland, Denemarken, Cyprus, Malta,
Litouwen, Slovenië, Luxemburg en Finland) viel weg; Luxemburg zit al in de eerste golf. Een
browser met oudere startinhoud krijgt dat eenmalig (`focusOutbound`). Elke golf heeft een eerste
mail met een LinkedIn-connectie, een tweede mail twee weken later, een belronde en LinkedIn Ads op
de bedrijvenlijst (€2.000 per golf, een inschatting). De eerste mail draagt de Bizzy-credits om
masterdata-, e-commerce- en marketingcontacten te verrijken (€500 per golf, €1.500 voor de labo's).
Elk kwartaal volgt een nieuwsbrief voor groothandels en labo's. In landen die vooraf toestemming
vragen, start een golf met LinkedIn en telefoon in plaats van mail.

Social posts gaan enkel via LinkedIn; het kanaal is het account waarvandaan gepost wordt
(Medipim, Maarten (CEO), Medipim Australia, Medipim USA).

Het team: Nele, Maarten, Ioana en Kjell (`OWNERS` in `src/data/meta.ts`).

| Script | Doel |
|---|---|
| `npm run dev` | Ontwikkelserver |
| `npm run build` | Typecheck en productiebuild in `dist/` |
| `npm run typecheck` | Alleen TypeScript controleren |
| `npm test` | Unit tests (planningslogica, budget, opslag) |

## Structuur

```
server/
  index.mjs          serveert dist/ achter de login, /api/impact/* en /api/crm/prospects
  login.mjs          inlogpagina, sessiecookie en rem op foute pogingen
  crm.mjs            prospects uit de CRM-database (alleen lezen)
  google.mjs         Search Console, GA4 en Google Ads (via GA4) met een OAuth-client met leesrechten
  teamleader.mjs     deals uit Teamleader, met het roterende refresh token
tools/
  teamleader-auth.mjs  Teamleader eenmalig autoriseren, token rechtstreeks naar Railway
  google-auth.mjs      Google eenmalig autoriseren (leesrechten), token rechtstreeks naar Railway
src/
  data/
    types.ts         Item, Todo, Budget, ContentPillar, ContentPiece, Dataset
    dimensions.ts    doelgroepen, producttypes, landen en bestaande/nieuwe markten
    schedule.ts      doorschuiven, urgentie, item verplaatsen met to do's
    templates.ts     standaard-to do's per type
    budget.ts        budgetpost per item, totalen per post, kwartaal, doelgroep en markt
    content.ts       contentmix per pijler, periode, tellingen per formaat en doelgroep
    prospects.ts     CRM-prospects: filteren, ontdubbelen en Excel-rijen
    repository.ts    opslaginterface + IndexedDB-implementatie
    store.tsx        React-state bovenop de repository
    seed.ts          startinhoud: eventkalender 2027, eenmalige updates
    seed-content.ts  budget 2027, contentpijlers en contentideeën
  i18n/
    nl.ts            Nederlandse interfacetekst (bron, bepaalt de vorm van het woordenboek)
    en.ts            Engelse vertaling
    index.ts         huidige taal, t, labels voor kanalen, statussen en to do's
  views/             Dashboard, Kalender, Beurzen, Campagnes, PR, Content, Budget, Impact, CRM Prospects, formulieren
  components/        knoppen, chips, pills, kalenderitems (Medipim-stijl)
  styles/
    medipim-tokens.css  kopie van public/tokens uit het design system
    app.css             app-stijlen, uitsluitend via --mp-* tokens
```

### Online versie (Railway)

De app draait op Railway, project `medipim-marketingkalender`, service `web`:
<https://medipim-marketing.up.railway.app>. Railway bouwt met `npm run build` en start
`npm start`: een kleine Node-server (`server/index.mjs`) die `dist/` serveert en de
impactcijfers ophaalt. Opnieuw deployen vanuit een lokale checkout:

```bash
railway link        # eenmalig: project medipim-marketingkalender, service web
railway up
```

De online versie vraagt een login via een eigen inlogpagina (`/login`, in `server/login.mjs`),
niet via het inlogvenster van de browser: dat weigerde in Edge na één foute of weggeklikte poging.
Na het inloggen blijft een sessiecookie 30 dagen geldig; "Afmelden" in de zijbalk wist hem.
Hoofdletters in de gebruikersnaam en spaties rond een geplakt wachtwoord tellen niet; na acht
foute pogingen wacht dat adres een kwartier. Scripts kunnen nog altijd een basic-auth-header
meesturen. Gebruikersnaam en wachtwoord staan niet in de code maar in de Railway-variabelen
`BASIC_AUTH_USER` en `BASIC_AUTH_HASH`; een nieuw wachtwoord meldt iedereen af. Het wachtwoord wijzigen:

```bash
node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" 'nieuw-wachtwoord' | railway variable set BASIC_AUTH_HASH --stdin
```

Railway deployt daarna opnieuw. Zonder die twee variabelen start de server niet.

De impactpagina gebruikt deze Railway-variabelen:

| Variabele | Waarvoor |
|---|---|
| `TEAMLEADER_CLIENT_ID`, `TEAMLEADER_CLIENT_SECRET` | De Teamleader-integratie van de website |
| `TEAMLEADER_REFRESH_TOKEN` | Een eigen autorisatie, gezet door `node tools/teamleader-auth.mjs` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | Desktop-client van het Google Cloud-project `medipim-marketing-machine` en een login met leesrechten op Search Console en Analytics, gezet door `node tools/google-auth.mjs <client JSON>` |
| `GA4_PROPERTY_ID` | De GA4-property van www.medipim.com |

CRM Prospects gebruikt `CRM_DATABASE_URL`: de Postgres-URL van de CRM (dezelfde als
`DATABASE_URL` in CRM-business-medimapper). De server opent ze in alleen-lezen-transacties en
houdt het resultaat bij tot er een nieuwe import is.

Een Teamleader-refresh token werkt één keer; de server bewaart het volgende op het volume
`/data` (`TOKEN_DIR`). Gebruik daarom nooit het token van de website of van een andere
omgeving: na `teamleader-auth.mjs` hoort het alleen op Railway. De Google-login hangt aan het
account dat toestemming gaf en leest wat dat account in Search Console en Analytics mag zien.

Wie de app gebruikt staat op `/statsjklm` (`server/stats.mjs`), achter dezelfde login maar
nergens gelinkt: wie nu online is, de bezoeken van de laatste 90 dagen en de meest bekeken
pagina's. Omdat iedereen één login deelt, zijn er geen namen: een sessie is één aanmelding in
één browser, met de browser en het IP-adres zonder het laatste deel. De app meldt elke geopende
pagina en, zolang het tabblad zichtbaar is, elke minuut dat ze in gebruik is (`/api/track`). De
server bewaart dat 90 dagen in `visits.jsonl` op het volume (`STATS_DIR`, standaard `/data`).

Lokaal: `npm run server` start de server op poort 8787 met de waarden uit `.env.local`
(niet in git), en `npm run dev` stuurt `/api` daarheen. Voor lokaal testen zetten
`teamleader-auth.mjs` en `google-auth.mjs` een access token van een uur in `.env.local`.

Gegevens blijven ook online lokaal per browser; collega's zien elkaars wijzigingen
pas met een gedeelde database (zie hieronder).

### Naar een gedeelde database

Alle opslag loopt via de interface `Repository` in `src/data/repository.ts`. Voor een
gedeelde backend schrijf je een tweede implementatie (bv. `ApiRepository`) en geef je die
aan `<StoreProvider repository={...}>`. De rest van de app hoeft niet te veranderen.

### Design tokens bijwerken

`src/styles/medipim-tokens.css` is een kopie van `public/tokens/medipim-tokens.css` uit het
design system. Kopieer het bestand opnieuw na een tokenwijziging daar. Iconen in
`src/icons.generated.ts` komen uit `vendor/material-symbols/rounded/` van dezelfde repo.

Zie [CONTRIBUTING.md](CONTRIBUTING.md) voor de werkwijze met branches en PR's.
