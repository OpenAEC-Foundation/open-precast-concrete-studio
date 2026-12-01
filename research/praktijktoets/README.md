# Praktijktoets prefab balkon- en galerijplaten

Op 1 december 2026 zijn dezelfde **838 openbare voorbeelden** vergeleken in Open Precast Concrete Studio 0.6.0 en 0.7.0. Beide versies exporteerden 837 platen. Bij 62 voorbeelden kon de invoer worden uitgebreid met een op tekening bemate sparing, een uit het bron-IFC gemeten profiel of een randuitsparing. Bij **59** werd het verschil met het gepubliceerde of onafhankelijk gemeten betonvolume kleiner. Bij de **drie** Hoco-platen werd het verschil groter. De bron, aannamen, tekening en meetuitkomsten zijn per element op te zoeken. [Offline rapport](rapport.html) · [Vergelijking per geval](vergelijking.json) · [Projectinvoer](voorbeelden.json) · [Brongegevens van de 62 wijzigingen](details.json) · [Resultaten 0.7.0](resultaten.json)

## Waarop de voorbeelden zijn gecontroleerd

| Bronvergelijking | Meetgrens | Versie 0.6.0 | Versie 0.7.0 |
|---|---|---:|---:|
| Lengte | 0,1 mm | 493/493 | 493/493 |
| Diepte | 0,1 mm | 494/494 | 494/494 |
| Totale hoogte van de betonvorm | 0,1 mm | 487/487 | 487/487 |
| Dikke en dunne zijde | 0,1 mm | 35/35 per zijde | 35/35 per zijde |
| Dikte in de middendoorsnede van een bron-IFC | 0,1 mm | 153/254 | **242/254** |
| Extra diktemetingen buiten het midden van een bron-IFC | 0,1 mm | 118/324 | **320/324** |
| Netto geprojecteerd oppervlak van bron-IFC | 0,00001 m² | 29/56 | **54/56** |
| Betonvolume uit fabrikantentabel, tekening of bron-IFC | 0,00051 m³ (0,51 liter) | 9/254 | **54/254** |
| Dezelfde 254 betonvolumes | 1% relatief | 27/254 | **75/254** |

De tabel telt alleen voorbeelden of meetpunten met de genoemde bronmaat. De absolute en relatieve volumekolommen gebruiken dezelfde 254 bronwaarden. In een productcatalogus kan een waarde op hele liters zijn afgerond. De oorspronkelijke betekenis van de volumekolom staat waar bekend bij `quantityBasis`. Het brongewicht helpt bij de identificatie van een type. De toets van het IFC-gewicht gebruikt het modelvolume maal de ingevoerde dichtheid. [Inventaris en bronlinks](voorbeelden.json)

De interne controle heeft een andere vraag. Volgen het scherm, het afdrukblad en het geëxporteerde betonlichaam dezelfde invoer? Bij de 837 exports van 0.7.0 zijn het bovenaanzicht, de nettohoeveelheid en **2.645 posities van de dwarssnede** gecontroleerd. De grootste afstand tussen de getekende en geëxporteerde contour was 0,000669 mm in plan en 0,000158 mm in doorsnede. De interne controle slaagde bij alle 837. [Meetresultaten per export](resultaten.json)

## Herkomst

| Openbare voorbeelden | Aantal | Beschikbare brongegevens |
|---|---:|---|
| Productcatalogi van fabrieken en leveranciers | 431 | Afzonderlijke productcodes met lengte, breedte, hoogte en massa. Van deze rijen hebben 195 een volume en 35 twee einddikten. Ze vertegenwoordigen 167 combinaties van buitenmaten. |
| Nederlandse en Belgische projecten en productietekeningen | 125 | Gebouwde toepassingen, soms met maatvoering. Drie Hoco-tekeningen voor De Waterkanten geven ook het volume per elementmerk. |
| Andere projecten van producenten | 226 | Benoemde realisaties met de door de producent gedocumenteerde kenmerken. Meerdere identieke platen op één project tellen als één brongeval. |
| Oorspronkelijke BIM-elementen | 56 | 43 maatsets in de Nederlandse dataset van Krijnen en Hesselink, 3 bij Multicom en 10 gepubliceerde Hi-Con-productmodellen. |

De inventaris omvat 806 balkon- en 32 galerijgevallen. Bij 282 projectvermeldingen geeft de bron alleen het elementtype als bruikbare invoer. Ze testen de editorroute met een voorbeeldplaat van 3.200 × 1.600 × 180 mm. Voor een vergelijking met de gerealiseerde plaat zijn daarin onvoldoende maten beschikbaar. De 18 m lange balkons bij Kalvebod Brygge 32 overschrijden de modelgrens van 12 m voor één plaat. Beide versies melden dat bij P0637. De producent beschrijft de onderverdeling in montage-elementen niet. [Projecten van Hi-Con](https://www.hi-con.dk/cases/) · [Kalvebod Brygge 32](https://www.hi-con.dk/cases/kalvebod-brygge-32/)

## Wat de details verklaren

- **Zenodo, 19 vlakke balkonplaten.** Bij P0001–P0019 zijn de rechthoekige uitsparingen uit de omtrek van het oorspronkelijke betonlichaam overgenomen. P0006 mist bijvoorbeeld een hoek van 700 × 1.460 mm en een hoek van 725 × 60 mm. Bij 300 mm plaatdikte scheelt dat 319,65 liter. Alle 19 nieuwe volumes liggen binnen 0,51 liter van het bron-IFC, tegenover nul in 0.6.0. [Nederlandse BIM-bronbestanden](https://zenodo.org/records/5047709) · [Brongeometrie en maten](details.json)
- **Zenodo, 24 balkon- en galerijplaten met geprofileerde bovenzijde.** Voor P0020–P0043 is de betoncontour gemeten op **41% van de plaatlengte**. Invoer zijn de knikpunten van de bovenzijde ten opzichte van de vlakke onderzijde. Bij vier platen komen daar randuitsparingen bij. Op **50%** zijn de oorspronkelijke 96 diktemetingen opnieuw vergeleken. Het aantal overeenkomsten steeg van 7 naar 96. Voor het hele volume gaan 0 naar 13 van 24 binnen 0,51 liter en 0 naar 18 van 24 binnen 1%. De afwijking aan de uiteinden is zichtbaar bij P0020. Op 17,32 mm van de kop is de bronplaat over haar volle diepte 312 mm dik. De snede op 41% heeft onder meer een goot met 182 mm restdikte. Eén herhaald dwarsprofiel geeft hier 36,50 liter te weinig beton. [Dataset van Krijnen en Hesselink, CC BY 4.0](https://zenodo.org/records/5047709) · [Profielstations en controlepunten](details.json)
- **Hi-Con, twee trekstangbalkons.** In de Basic Line en Comfort Line heeft het beton twee doorgaande sparingen met een vrije projectie van 28,75 × 105 mm. Aan elke sparing sluit over 110 mm een schuin bovenvlak aan. De volumeoverschatting daalt van 1,166 naar 0,528 liter bij de Basic Line en van 1,183 naar 0,544 liter bij de Comfort Line. De bron bevat ook twee horizontale zeskantige boringen van 400 mm diep vanuit de kopranden. Na aftrek van de overlap met de doorgaande sparingen vertegenwoordigen die samen 0,494 liter. De modelinvoer omvat de verticale sparingen en de schuine bovenvlakken. De vier extra doorgaande diktemetingen die nog afwijken vallen in die zijboringen. Voor de tien Hi-Con-modellen blijven alle 70 oorspronkelijke middendikten binnen 0,1 mm. [Hi-Con-producten en oorspronkelijke IFC-downloads](https://www.hi-con.com/nl/producten/concept-balkons/) · [Bronmetingen van de boringen](details.json)
- **Belgorod, 14 loggiaplaten met luik.** Bij 2.380 × 1.490 × 220 mm is het volle volume 0,780164 m³. Een luik van 600 × 600 mm door de volle dikte neemt 0,079200 m³ in. De nieuwe export geeft 0,700964 m³ bij een tabelwaarde van 0,701 m³. Dertien van de veertien gevallen vallen binnen 0,51 liter, alle veertien binnen 1%. Alleen voor het getekende type van 3.580 mm zijn de afstanden van 450 en 445 mm tot de luikranden bemaat. Voor de dertien andere typen is dezelfde positie aangenomen, telkens voor de linkse uitvoering. [Fabriekstabel en principeschets, pdf-blad 56](https://belbeton.ru/upload/iblock/b65/omtyy0ezq1jgsyiaykmfpb2ca1ov9htk.pdf#page=56)
- **Hoco, De Waterkanten in Lisse.** De drie productietekeningen vermelden een HWA van Ø80. Het hart ligt op 300 mm uit de betonnen gevelrand en op 415 mm uit de linkerzijrand bij A01 en A04 of de rechterzijrand bij A06. De berekening noemt 235 mm als gemiddelde rekendikte en bespreekt verplaatsing van de HWA. Deze proef volgt de getekende positie en gebruikt de eerdere vereenvoudiging van plaat en langsgoot. De fysieke doorvoer haalt telkens circa 1,18 liter beton weg. De onderschatting neemt daardoor toe tot respectievelijk 140,49, 175,60 en 131,44 liter. Voor een kleinere afwijking zijn de plaatselijke plaat- en randhoogten nodig. [Rekenuitgangspunten, blad 50](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=50) · [A01](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=51) · [A04](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=74) · [A06](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=95)

De twaalf overige afwijkingen in de oorspronkelijke middendikten betreffen de drie Multicom-platen. De bronlichamen bevatten onder meer geprofileerde randen en een goot waarvan de bodem langs de plaatlengte in hoogte verloopt. De huidige inventaris gebruikt voor deze drie gevallen de eerdere vormbenadering. [Oorspronkelijk IFC-bestand in de dataset Schependomlaan](https://github.com/openBIMstandards/Archive-DataSetSchependomlaan)

## Meetmethode

1. De inventaris bewaart productcode, projectnaam of BIM-identificatie en de bronlink. Bij gebouwmodellen tellen op verschillende bouwlagen herhaalde exemplaren met dezelfde maatset één keer mee. De tien afzonderlijk gepubliceerde Hi-Con-producten behouden hun productidentiteit. De invoerkeuzen per geval staan bij `input` en voor de 62 wijzigingen bij `modelBasis`. Zonder detailmaten gebruikt de proef de eerder gedocumenteerde aannamen voor afschot, goot, opstand of volle omhulling. Twee bekende einddikten geven een lineair verloop.
2. Bij Hi-Con wordt het grootste afzonderlijke betonlichaam uit de IFC-Body genomen, met de fabrikantgevel als Y-nulpunt. De overige bron-IFC's gebruiken de assen van de kleinste omschreven rechthoek als meetreferentie. Elke BIM-rij bewaart onder meer de bestands-hash en het IFC-elementnummer. Rechthoekige randuitsparingen worden uit de geprojecteerde broncontour afgeleid, de maatsneden uit driehoeken die een verticale meetdoorsnede snijden. Het gepubliceerde betonvolume speelt bij geen van beide bewerkingen een rol als invoer.
3. De twee versies gebruiken dezelfde 254 punten in het midden en dezelfde 324 aanvullende bronpunten buiten het midden. De dikte is de verticale lengte door het materiaal. Bij de oorspronkelijke meting in het midden telt een punt alleen als de bron twee eenduidige snijhoogten heeft. De extra meting telt bij meerdere materiaallagen de lengten op en registreert nul bij een doorgaand gat. Een punt in een uitsparing bevestigt haar doorgang op die plek. Een extra snede controleert een andere locatie van hetzelfde bronobject. Een onafhankelijke volumecontrole vergelijkt het hele IFC-lichaam met de bronhoeveelheid.
4. Playwright opent elk ontwerp in Edge, leest de SVG van de tekening en het afdrukblad en downloadt de IFC met de exportknop. IfcOpenShell leest de mesh terug, controleert geslotenheid en oriëntatie en meet omtrek, doorsnede en volume. Ook de IFC-eenheid, het elementmerk, het opgegeven nettovolume en het modelgewicht worden gecontroleerd. Bij de 0.7.0-tekeningen liggen meetstations op een kwart, een half en driekwart van de lengte en, waar van toepassing, in de lokale profielen en sparingen. [Voorbereiding bronmetingen](../../scripts/praktijk-bronifc.py) · [Geometrische IFC-controle](../../scripts/praktijktoets.py)

## Opnieuw uitvoeren

Vanaf de hoofdmap met Edge, Node.js en uv kan de actuele inventaris rechtstreeks worden beproefd. Het uitvoerpad bevat na afloop de 837 IFC-bestanden en de schermmetingen.

~~~powershell
npm ci
node scripts/praktijk-editor.cjs research/praktijktoets/voorbeelden.json dist/praktijk-070
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijktoets.py research/praktijktoets/voorbeelden.json dist/praktijk-070 --report research/praktijktoets/resultaten.json
~~~

De oorspronkelijke 0.6.0-inventaris en het bijbehorende browserscript staan samen in de onderstaande revisie. Wie de twee versies vergelijkt, gebruikt voor de oude export de oude invoer en voor de meting de huidige inventaris met dezelfde bronpunten. Het vergelijkingsscript verwacht achtereenvolgens het oude rapport, het nieuwe rapport en het uitvoerbestand. Daarna kan het zelfstandige HTML-rapport opnieuw worden opgebouwd.

~~~powershell
git worktree add --detach ../open-precast-praktijk-060 fb03fd3c84e85cd9d96556306e3764d854dc4e1e
npm ci --prefix ../open-precast-praktijk-060
node ../open-precast-praktijk-060/scripts/praktijk-editor.cjs ../open-precast-praktijk-060/research/praktijktoets/voorbeelden.json dist/praktijk-060
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijktoets.py research/praktijktoets/voorbeelden.json dist/praktijk-060 --report dist/praktijk-060/meetrapport.json
uv run --python 3.12 python scripts/praktijk-vergelijk.py dist/praktijk-060/meetrapport.json research/praktijktoets/resultaten.json research/praktijktoets/vergelijking.json
uv run --python 3.12 python scripts/praktijkrapport.py research/praktijktoets
~~~

Om ook de invoer uit de primaire bronbestanden te herhalen, plaats de oorspronkelijke IFC's uit de inventaris onder hun bestandsnamen in `dist/bronifc`. De Hi-Con-bestandslijst bevat de fabrikant-URL per bestand. Voor Schependomlaan is dit `MULTICOM-balkons.ifc`. De eerste opdracht meet de 56 BIM-gevallen. De tweede leest de oorspronkelijke contouren en sneden opnieuw, schrijft de 62 detailrijen en werkt de overeenkomstige projectinvoer en meetpunten bij. [Hi-Con-bestandslijst](hicon-ifc.json) · [Reconstructiescript](../../scripts/praktijk-details.py)

~~~powershell
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijk-bronifc.py dist/bronifc research/praktijktoets/hicon-ifc.json dist/gemeten-bronnen.json
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijk-details.py dist/bronifc research/praktijktoets/voorbeelden.json research/praktijktoets/details.json --update-inventory
~~~
