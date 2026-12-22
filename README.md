# Open Precast Concrete Studio

Met Open Precast Concrete Studio teken je prefab balkon- en galerijplaten, maak je een elementblad en exporteer je het betonlichaam naar IFC4.

**Bekijk de [detailfilm van 87 seconden](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/download/v0.13.4/Open-Precast-Concrete-Studio-Detailfilm-1080p-NL.mp4).** De film is opgenomen uit de echte app en laat sparingen, roosters, afschot, goot, HWA, waterhol, waarschuwing voor een te lage buitenlip, kozijnkeep, ringgoot en BIM-gegevens zien. De [bewerkbare videobronnen](video/open-precast-demonstratie/README.md) staan in deze repository.

De Windows-app gebruikt dezelfde Rust/WASM 3D-engine als Open Stair Studio. In de 3D-weergave klik of sleep je de **ViewCube** om een aanzicht te kiezen, wissel je tussen perspectief en orthografisch, en gebruik je **Snijbox** om het beton met zes instelbare vlakken en een Z-draaiing te bekijken. De snijbox verandert het betonvolume en de IFC-export niet. [Techniek, herkomst en fallback](viewport/README.md)

De editor toont alleen instellingen die bij de huidige keuzes passen. Bijvoorbeeld: de Isokorf-invoer verdwijnt bij een ander aansluitprincipe, een ringgoot is alleen zichtbaar bij een geschikte contour en een ronde sparing heeft geen roostersponning. Een actieve instelling in een geopend ontwerp blijft zichtbaar als deze een conflict veroorzaakt, zodat je de keuze kunt corrigeren.

Het BIM-paneel en de IFC4-export vullen de classificatie automatisch in: **23.22** voor een constructieve balkonplaat en **23.23** voor een constructieve galerijplaat. Het IFC-materiaal krijgt de NAA.K.T.-naam `beton_gewapend_prefab-element`. De IFC bevat een herkenbare elementnaam en type, het elementmerk, de gekoppelde bouwlaag en de standaardkenmerken `IsExternal` en `LoadBearing`. Indicatieve staven, isolatiekernen en roosters krijgen dezelfde functionele NL-SfB-code en elk een afzonderlijk, generiek NAA.K.T.-materiaal; projectspecifieke productgegevens blijven aan de leverancier en constructeur. Bronnen: [BIM basis ILS](https://www.digigo.nu/ilsen-en-richtlijnen/bim-basis-ils/), [NAA.K.T. v2.5](https://www.digigo.nu/ilsen-en-richtlijnen/bim-basis-ils/praktijk/1-naa-k-t-eenduidige-materiaalbenaming/) en [NL-SfB voor balkons en galerijen](https://www.dycore.nl/wp-content/uploads/2019/10/Dycore-Toelichting-aanbrengen-NL-SfB-coderinga.pdf).

Optioneel kun je een rechthoekige sparing een **roostersponning en stalen inlegrooster** geven en indicatieve **wapening** en **Isokorf-modules** aan de gevel toevoegen. In 3D laat **Toon inbouwdelen** de staven, modules en het rooster vrij zien. In IFC4 blijven deze objecten gescheiden van de betonplaat; alleen de roostersponning mindert het betonvolume. [Modelgrenzen en bronnen](docs/wapening-isokorf-rooster.md)

![Doorsnede op X = 200 mm in balkonplaat BP-T01 met de zeskantige zijboring, 32 mm over de punten](docs/trekstang-zijboring.png)

## Installeren op Windows

Download het bestand met de uitgang `windows-x64-setup.exe` en voer het uit. De installer installeert de app voor je eigen Windows-account. Open daarna **Open Precast Concrete Studio** vanuit Start. Tekenen en exporteren werken lokaal. [Download de nieuwste release](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/latest)

Vanaf versie 0.11.2 controleert de Windows-app bij het openen of een nieuwere GitHub-release beschikbaar is. Bij een nieuwe versie verschijnt boven het tekengebied een melding met **Bijwerken**. Met **Updates controleren** in de bovenbalk kun je opnieuw controleren. De app bewaart eerst de lokale werkversie, downloadt de officiële installer, vergelijkt de SHA-256 met de GitHub-release en opent de installer. Rond de installatie in Windows af. De updatecontrole heeft internet nodig; tekenen en IFC-export blijven offline werken. Versie 0.10.0 en ouder hebben nog geen updateknop: installeer de nieuwste versie eenmalig via de releasepagina.

De interface gebruikt de [OpenAEC-stylebook](https://github.com/OpenAEC-Foundation/OpenAEC-style-book) huisstijl: het OpenAEC-symbool, lokaal meegeleverde Inter, Space Grotesk en JetBrains Mono, het amberaccent, de kleurvlakken en afgeronde componenten. De bestaande OpenAEC Blueprint-tokens regelen lichte en donkere weergave. Op de amberkleurige actieknop blijft donkere tekst staan omdat die combinatie een hoger tekstcontrast heeft dan wit op amber.

**Opslaan** opent een Windows-dialoog voor het bewerkbare `.ifcx`-ontwerp. Met **Exporteer IFC4** kies je waar het `.ifc`-bestand komt. **Elementblad** bewaart de tekening als liggende A4-PDF. **Open ontwerp** opent een eerder opgeslagen plaat.

De installer gebruikt Microsoft Edge WebView2. Als deze runtime op de computer ontbreekt, downloadt de installer deze bij de eerste installatie.

De ZIP op dezelfde releasepagina bevat de webversie en voorbeelden. Pak de ZIP uit en open `index.html` in Edge of Chrome. De voorbeelden kun je ook openen in de Windows-app. [Galerijplaat met afwatering](examples/GP-A01.opc.json) · [Balkon met gemeten randprofiel](examples/BP-P01.opc.json) · [Galerijplaat met opstand](examples/GP-Z01.opc.json)

## Een plaat tekenen

Met **Nieuw** kies je uit vier startmodellen. De rechte balkonplaat, de galerij met afwatering, het balkon met gevelsponning en het gemeten Hi-Con-profiel hebben elk een voorbeeld van hun doorsnede. Geef het nieuwe element een merk en een bouwlaag. Lengte loopt evenwijdig aan de gevel, diepte vanaf de gevel naar de vrije rand. Het doorgetrokken loopvlak ligt aan de gevel op lokaal peil nul.

Bij **Lineair dikteverloop** stel je de verticale plaatdikte in aan de gevel en aan de vrije rand. Het afschot bepaalt de bovenzijde. De dikten bepalen de onderzijde. Een rechthoekige of schuine verdikking kan aan de gevel of aan de vrije rand liggen. De opstand en randverdikking tellen beide mee in het volume binnen de gekozen plattegrond.

Bij **Hi-Con · gemeten doorsnede** volgt de editor een vaste snede van 2.210 mm diep door het betonlichaam van het onderzochte balkon. De gevelneus en het waterhol bepalen mede de plaatselijke dikte. Het loopvlak heeft 1% afschot. Bij een rechthoekige lengte van 2.200 mm levert de over die lengte doorgetrokken snede 0,425991962 m³ beton op. Het fabrikantmodel bevat daarnaast plaatselijke geometrie en afzonderlijke onderdelen. [Meting en bron](docs/bim-referentie.md)

De drie tekenweergaven gebruiken hetzelfde elementmodel. Zoom met het muiswiel rond de aanwijzer of met **+** en **−**. In 3D draai je de plaat door te slepen en verschuif je haar met Shift en slepen. In bovenaanzicht en doorsnede kun je direct slepen. **Passend in beeld** brengt de hele tekening terug. Het elementblad bevat het bovenaanzicht, de gekozen doorsnede, maatvoering in millimeters, reserveringen en hoeveelheden. In de webeditor opent **Elementblad** het afdrukvenster.

### Sparing of plaatselijk randprofiel tekenen

1. Kies **Sparing toevoegen**. Vul voor een rechthoek de breedte en diepte in, of voor een ronde doorvoer de diameter. X en Y zijn de coördinaten van het hart, gemeten vanaf de linkerzijde en de gevel. Een rechthoek mag over de plaatrand vallen om een open randuitsparing te maken. Een ronde doorvoer ligt helemaal binnen de plaat.
2. Kies **Randprofiel toevoegen**. Selecteer de gevelzijde of vrije rand, boven- of onderzijde en het traject tussen begin-X en eind-X. Geef de breedte, hoogte en afstand tot de rand op. Met een rechthoekig of schuin profiel kun je plaatselijk beton toevoegen of wegnemen. Bij een schuine vorm kun je aangeven aan welke kant de grootste hoogte ligt.
3. Open **Doorsnede** en vul **Snede X (mm)** in. Op het bovenaanzicht van het elementblad staat waar die snede ligt. Een snede door een doorgaande sparing laat de afzonderlijke betondelen zien. De IFC bevat het volledige 3D-lichaam en de nettohoeveelheid beton.

Met **Zijboring toevoegen** teken je een horizontale zeskantige boring vanaf een rechte linker- of rechterkopkant. Geef de boordiepte, de maat over twee tegenoverliggende punten en de hartcoördinaten Y en Z op. In bovenaanzicht zie je de verborgen contour gestippeld. In doorsnede zie je de vorm en de ligging in het beton. Kruist de boring een verticale sparing, dan neemt het betonvolume alleen af waar nog beton zat.

Open **BP-T01** en vergelijk drie sneden. Op X = 100 mm loopt de zijboring door de verticale trekstanguitsparing. Op X = 200 mm zie je de zeskant midden in het beton. Op X = 1.100 mm ligt de boring buiten de snede. De twee boringen zijn elk 400 mm diep en 32 mm over de punten. Samen nemen ze na aftrek van overlap 0,494 liter weg. De IFC-export meet 0,424860 m³, het grootste betonlichaam in de leveranciers-IFC 0,424826 m³. [Bewerkbaar voorbeeld](examples/BP-T01.opc.json) · [Elementblad op X = 200 mm](examples/BP-T01.pdf) · [IFC4-export](examples/BP-T01.ifc) · [Oorspronkelijk IFC van Hi-Con](https://www.hi-con.com/media/2oxh1j2q/hi-con-2000x2200x65-115-trekstang.ifc)

Met **Ingemeten bovenzijde** voer je per profielpunt de afstand Y vanaf de gevel en de hoogte Z vanaf de vlakke onderzijde in. Gebruik millimeters en herhaal de Y-waarde voor een verticale sprong. Plaatselijke profielen en sparingen kun je daarna aan deze doorsnede toevoegen.

Met **Ongedaan maken** en **Opnieuw** kun je veldwijzigingen in de huidige plaat terugdraaien en herstellen. Begin je een ander element, dan start voor dat element een nieuwe bewerkingsgeschiedenis. Eerdere platen zijn terug te vinden bij **Werkversies**.

### Gevelsponning tekenen

Schakel **Gevelsponning bovenzijde** in en geef de breedte vanaf de gevel en de verticale diepte op. De uitsparing volgt het loopvlak over de hele plaatlengte. Bij BP-S01 neemt de sponning van 120 × 30 mm precies 11,52 liter beton weg. Met de schuine verdikking onder de gevelzijde komt het netto betonvolume op 0,90048 m³. [Bewerkbaar voorbeeld](examples/BP-S01.opc.json) · [Elementblad](examples/BP-S01.pdf) · [IFC4](examples/BP-S01.ifc) · [Vergelijking van de twaalf referentiebeelden](docs/ontwerpreferenties.md)

Bij **Getypeerde randdetails** kies je per zijde een standaardrand, metselwerkopstand of kozijnsponning. Een opstand en sponning kunnen elk een gekoppelde ondersprong krijgen. Voer begin en einde langs de gekozen zijde in; langs kopkanten zijn dat Y-maten vanaf de gevel. De standaardrand verandert de geometrie niet. Bij een hoek worden gelijke details met dezelfde maten tot één betonlichaam samengevoegd. Tegenstrijdige details en overlapping met een doorlopend geveldetail of de ringgoot worden met een gerichte melding geweigerd. Alle maten zijn ontwerpinput, geen vaste VEBO-productmaten. [Bewerkbaar hoekvoorbeeld](examples/BP-VEBO-D01.opc.json) · [IFC4](examples/BP-VEBO-D01.ifc)

### Afwatering tekenen

Kies bij **Afwatering** een rechthoekige langsgoot of een V-goot in het loopvlak. Vul de breedte, verticale diepte en afstand van de vrije rand tot de buitenste lip in. Met **V-waterhol onderzijde** teken je op dezelfde manier een afzonderlijke druipgroef. Beide details lopen evenwijdig aan de gevel en eindigen bij de werkelijke plaatcontour. De uitsparingen zijn zichtbaar op het elementblad en in de 3D-geometrie van de IFC. Het elementpaneel toont het uitgespaarde volume in liters en de resterende hoeveelheid beton in m³.

Met **HWA-reservering** plaats je het hart van een toekomstige afvoer op de gootbodem. Zonder langsgoot ligt het punt op de vrije rand. De invoer loopt van 0% links tot 100% rechts op de plaatselijke plaatbreedte. Tekening en IFC geven de coördinaten van de reservering door zolang die op het beton ligt. Voor een fysieke HWA-doorvoer voeg je bij **Sparingen** de opening met de opgegeven diameter en hartcoördinaten toe. Het gemeten Hi-Con-profiel bevat zijn eigen waterhol.

De editor vergelijkt de hoogte van de buitenlip van de goot met die van de HWA-reservering. Bij een V-goot van 300 mm breed en 2 mm diep op een loopvlak met 2% afschot ligt de buitenlip 1 mm lager dan de HWA. Dit hoogteverschil verschijnt bij de elementgegevens en op het elementblad. Je kunt het ontwerp verder bewerken en exporteren.

Voorbeeld GP-A01 is een galerijplaat van 3.600 × 1.800 mm met een langsgoot van 120 × 20 mm en een waterhol van 16 × 8 mm. De twee uitsparingen nemen samen 8,8704 liter beton weg. Het netto volume is 1,0765296 m³. [Elementblad](examples/GP-A01.pdf) · [IFC4](examples/GP-A01.ifc) · [Fabrikantdetails en metingen aan 3D-bestanden](docs/afwatering.md)

## Fabrikantprofielen en BIM

- **Generiek** bewaart het element zonder leverancierselectie.
- **Olbecon** vergelijkt balkonlengte, diepte en berekende massa met respectievelijk 10.000 mm, 3.000 mm en 17.000 kg. Een overschrijding blijft zichtbaar en het ontwerp blijft bewerkbaar. De bron noemt deze waarden specifiek voor balkons. [Olbecon](https://www.olbecon.nl/prefab/balkons-en-galerijplaten)
- **Vebo** vergelijkt het afschot met het vlakke loopvlak van het standaardbalkon. De editor tekent een ringgoot, inpandige contouren en getypeerde randtrajecten voor standaardrand, metselwerkopstand en kozijnsponning, beide ook met ondersprong. Passende hoekdetails delen één betonlichaam en tegenstrijdige hoeken worden geweigerd. Maten blijven door de ontwerper te bepalen; een VEBO-IFC met bronvolume is nog nodig voor een kwantitatieve bronvergelijking. [Onderzoek VEBO-concept en huidige dekking](docs/vebo-onderzoek.md) · [VEBO standaardbalkon](https://www.vebo.nl/balkonconcept)
- **OMG Prefabbeton** vergelijkt zowel balkons als galerijen met de algemene productiematen van het atelier (10.000 × 4.500 mm en 16.000 kg). Voor de uitvoering met klokput laat de app zien of de goot en HWA-positie zijn ingetekend. [OMG, producten en productiemogelijkheden](https://www.omgprefabbeton.be/)
- Een daadwerkelijk IFC2X3-fabrikantmodel van **Hi-Con Basic Line** is onderzocht op onder meer plaattype, randgeometrie en de betekenis van oppervlaktes. [Modelvergelijking met meetpunten en bronbestand](docs/bim-referentie.md)
- De Nederlandse informatiekaart voor balkon- en galerijplaten onderbouwt de keuze voor `IfcSlab`, bouwlaag, elementmerk, maatvoering en voorzieningen. [Henselmans, informatiekaart p. 22](https://henselmans.nl/uploads/disk-162-cms/Downloads/BIM/HENSELMANS%20BIM%20Informatiekaarten%20V1.2-compressed.pdf)

**Exporteer IFC4** schrijft één gesloten betonlichaam als `IfcSlab/FLOOR`, in een bouwlaag met de ingevoerde naam. Het bestand bevat materiaal, lokale plaatsing, projectieoppervlak, betonvolume en indicatieve massa. Het peil is lokaal. Na heropenen van het ontwerp of een maatrevisie houdt het element dezelfde IFC-identiteit.

**Werkversies** bij **Element ontwerpen** geeft toegang tot eerdere lokale ontwerpen. Als je een andere plaat opent of met **Nieuw** begint, kun je hier terug naar de vorige tekening. Versie 0.10.0 leest werkversies uit 0.4.1 tot en met 0.9.0. Nieuwe bewerkingen hebben een eigen opslagplek en zijn ook na tussentijds gebruik van een oudere versie beschikbaar. Ze zijn gekoppeld aan het lokale app- of browserprofiel.

**Opslaan** bewaart het ontwerp als zelfstandig, bewerkbaar `.ifcx`-bestand. Bestaande `.opc.json`-bestanden blijven leesbaar en worden bij migratie niet overschreven. Bestanden uit ontwerpformaten 0.2 tot en met 0.8 behouden hun details, doorsnede en IFC-identiteit. Concepten uit 0.1 krijgen bij migratie een identiteit.

## Feedback in de app

**Feedback** in de titelbalk opent een Nederlands formulier voor fouten, ideeën en vragen. Zolang registratie bij Open Feedback Studio in behandeling is, kun je de melding via **Concept opslaan** lokaal bewaren als tekstbestand. Na activering van het app-id kan dezelfde dialoog de melding naar de centrale dienst verzenden. [Open Feedback Studio](https://open-feedback-studio.pages.dev)

## Basis uit Open Stair Studio

Overgenomen uit de lokale Open Stair Studio-distributie zijn de OpenAEC Blueprint-ontwerptokens. Bron en licentie staan in `public/blueprint`. Net als in de prefabtrapmodule leidt `build()` uit de gecontroleerde parameters de geometrie en hoeveelheden af. De applicatiecode staat in `src/`, de gedeelde OpenAEC-stijlen in `public/`. De webeditor heeft een eigen plaatmodel, tekenmodule en IFC4-schrijver.

## Controles herhalen

Versies 0.7.0 en 0.8.0 zijn met dezelfde 838 projecten, catalogustypen en BIM-elementen vergeleken. Van 837 geëxporteerde platen zijn 2.743 sneden vergeleken tussen scherm, afdrukblad en IFC. Eén balkon van 18 m overschrijdt de invoergrens voor één plaat. Bij 242 van 254 diktemetingen in de middensnede en bij 387 van 400 aanvullende meetpunten is het verschil met de bron maximaal 0,1 mm. Alle twaalf gemeten binnencontouren van de Hi-Con-zijboringen komen overeen. Van 254 bronvolumes vallen er 56 binnen 0,51 liter en 78 binnen 1%. [Onderzoek en meetmethode](research/praktijktoets/README.md) · [Doorzoekbaar offline rapport](research/praktijktoets/rapport.html)

Voor versie 0.10.0 zijn dezelfde 838 gevallen opnieuw door de editor en IfcOpenShell gehaald. De samenvatting én alle uitkomsten per dossier zijn gelijk aan de opgeslagen meting. De gekoppelde randdetails hebben afzonderlijke toetsgevallen voor hoeken, doorsneden en IFC-volumes.

Bij **Hoco A01, De Waterkanten in Lisse**, geeft de productietekening 8,045 m³ op. Het gereconstrueerde loopvlak, de randdoorsnede met goot en opleglip, de insprong en de HWA leveren samen 8,001279 m³. In versie 0.7.0 was dat 7,904505 m³. De bronnotitie laat per plaat het effect van de afzonderlijke wijzigingen zien en geeft aan welke hoeken zijn vereenvoudigd. [Bewerkbaar Hoco-voorbeeld](examples/Hoco-A01.opc.json) · [IFC4-export](examples/Hoco-A01.ifc) · [Productietekeningen en volumebalans](research/praktijktoets/hoco.md)

Gebruik op de ontwikkelmachine Node.js, npm, Edge en uv.

```powershell
npm ci
npm run verify
```

De installatie is alleen nodig voor de ontwikkelcontroles. De volledige controle voert de modeltests uit, opent de lokale HTML-pagina in Edge, bedient de editor en controleert de IFC4-bestanden met IfcOpenShell. De onafhankelijke inspectie gebruikt Python 3.12 via uv. Voor geïnstalleerd Chrome in plaats van Edge kun je `OPCS_BROWSER=chrome` instellen.

Voorbeeld GP-Z01 heeft een afgeschuinde hoek van 450 × 450 mm en een opstand van 80 × 140 mm. Oppervlak in plan is 8,17875 m², volume 1,68727 m³ en verval 27 mm. Het meegeleverde IFC-bestand is heropend en nagemeten. De PDF bevat één liggend A4-elementblad.

Voor een onafhankelijke vergelijking met het oorspronkelijke fabrikantbestand, download je het IFC2X3-model uit de onderzoeksnotitie en voer je `npm run test:ifc -- --source-reference "pad/naar/fabrikant.ifc"` uit.

## Repository en distributie

De applicatie gebruikt de AGPL-3.0-licentie. De meegeleverde Blueprint-tokens hebben een eigen bronvermelding en licentie. [Applicatielicentie](LICENSE) · [Blueprint](public/blueprint/NOTICE.txt)

GitHub Actions voert de model-, browser- en IFC-controles uit bij een push naar `main` en bij pull requests. Voor een release bouwt GitHub de Windows x64-installer met Tauri en NSIS. De installatietest start het geïnstalleerde programma, tekent een balkonplaat en controleert het geëxporteerde bestand met IfcOpenShell. Na de geslaagde controles publiceert de releaseworkflow de installer, de webversie als ZIP en `SHA256SUMS.txt`. [Releasenotities](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/main/.github/release-notes.md)

Lokaal bouw je de installer op Windows met Node.js, Rust voor MSVC, de Visual Studio C++ Build Tools en WebView2. Voer `npm ci` en `npm run desktop:build` uit. De installer verschijnt in `target/release/bundle/nsis/`. De webversie verpak je met `py scripts/package-release.py`.
