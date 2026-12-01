# Praktijktoets prefab balkon- en galerijplaten

Dezelfde 838 openbare voorbeelden zijn vanuit de editor geopend in versie 0.7.0 en 0.8.0. Voor de twee Hi-Con-trekstangbalkons zijn horizontale zijboringen uit het oorspronkelijke betonlichaam opgemeten. Voor drie Hoco-balkons zijn de productietekeningen, constructieve uitgangspunten en een aanvullende detailtekening opnieuw onderzocht. De overige 833 invoeren zijn identiek gebleven. [Rapport voor offline gebruik](rapport.html) · [Meetresultaten](resultaten.json) · [Gepaarde meting per voorbeeld](vergelijking.json) · [Bronnen en projectinvoer](voorbeelden.json)

## Uitkomsten

| Vergelijking met de bron | Meetgrens | Versie 0.7.0 | Versie 0.8.0 |
|---|---|---:|---:|
| Lengte / diepte | 0,1 mm | 493/493 · 494/494 | 493/493 · 494/494 |
| Totale hoogte | 0,1 mm | 487/487 | 487/487 |
| Dikte aan dikke en dunne zijde | 0,1 mm | 35/35 per zijde | 35/35 per zijde |
| Dikte in de middendoorsnede van bron-IFC's | 0,1 mm | 242/254 | 242/254 |
| Materiaaldikte op aanvullende XY-meetpunten | 0,1 mm | 335/400 | 387/400 |
| Volledige binnencontour van een Hi-Con-zijboring | 0,1 mm | 0/12 | 12/12 |
| Netto geprojecteerd oppervlak | 0,00001 m² | 54/56 | 54/56 |
| Betonvolume | 0,51 liter | 54/254 | 56/254 |
| Betonvolume | 1% relatief | 75/254 | 78/254 |

Bij 5 platen werd de absolute afwijking van het bronvolume kleiner, bij 0 groter en bij 249 gelijk binnen de rekenruis van 0,00001 liter. De 254 beschikbare bronvolumes komen uit producttabellen, productietekeningen en originele IFC-lichamen. Bij een tabelwaarde kan de fabrikant op hele liters hebben afgerond. De geometrische invoer gebruikt de opgemeten maten. De bronvolumes blijven beschikbaar voor de onafhankelijke controle achteraf. [Bronkwantiteiten, toleranties en verschillen per geval](vergelijking.json)

Beide versies exporteerden 837 platen. Alle 2.743 geteste snijposities in versie 0.8.0, inclusief binnencontouren, zijn vergeleken tussen scherm, afdrukblad en het heropende IFC-lichaam. Het grootste contourverschil was 0,000669 mm in plan en 0,000188 mm in doorsnede. De enige weigering was P0637, waar de producent een balkon van 18 m beschrijft en de editor maximaal 12 m voor één element accepteert. De elementindeling is in die bron onbekend. [Meetresultaten per export](resultaten.json) · [Kalvebod Brygge 32](https://www.hi-con.dk/cases/kalvebod-brygge-32/)

### Hi-Con-trekstangbalkons

Op beide kopvlakken van het Basic Line- en Comfort Line-betonlichaam zit een horizontale zeskant met 32 mm over de hoekpunten. Vanaf de linker- en rechterkop loopt de boring 400 mm naar binnen. Het hart ligt op Y = 2.010 mm vanaf de gevel en Z = −57,1 mm ten opzichte van het aan de gevel doorgetrokken loopvlak. De zeskant en de eindkappen zijn gemeten aan de driehoeken van het oorspronkelijke IFC2X3-bestand. De zijboring kruist een bestaande verticale doorvoer van 28,75 mm breed. Na aftrek van beide overlappingen ontbreekt door de nieuwe boringen samen 0,493842 liter extra beton per plaat. [Hi-Con Basic Line, origineel IFC](https://www.hi-con.com/media/2oxh1j2q/hi-con-2000x2200x65-115-trekstang.ifc) · [Productbestanden met URL's](hicon-ifc.json)

| Element | Bronvolume m³ | IFC 0.7.0 m³ | IFC 0.8.0 m³ | Resterend verschil in liter |
|---|---:|---:|---:|---:|
| P0049 Basic Line | 0,424825731 | 0,425353381 | 0,424859539 | +0,033808 |
| P0056 Comfort Line | 0,502262102 | 0,502806465 | 0,502312623 | +0,050521 |

Op zes X-posities per plaat is de volledige Y/Z-binnengrens vergeleken met een afzonderlijke doorsnede uit het fabrikantenmodel. De grootste afstand is 0,000048 mm. Verticale meetlijnen raken daarnaast de schuine zeskantflanken, de verticale doorvoer en het massieve beton direct voorbij de blinde kop. De meting omvat vier posities op 0,123 mm aan weerszijden van beide booreinden per plaat. [Binnencontouren en boorparameters](details.json)

De kleine overschatting is herleid tot afzonderlijke blinde gaten vanaf het loopvlak. De Basic Line-bron heeft er vier van 8,452636 cm³. De Comfort Line heeft naast die vier nog twee van 8,356282 cm³. De volumes zijn berekend door per gat de zestien opgemeten zij- en bodemdriehoeken te integreren ten opzichte van het ononderbroken loopvlak. Dit verklaart respectievelijk 0,033811 en 0,050523 liter. Het model bevat de horizontale zijboringen. Op de tien meetpunten bij de verticale blinde gaten blijft de getekende dikte afwijken van de bron. [Meetstaat per bovenste uitsparing en bronbestands-hash](details.json)

### Hoco, De Waterkanten in Lisse

In de oorspronkelijke proef is de buitencontour gevuld met de gemiddelde rekendikte van 235 mm. Op de vorm- en knopenbladen staan verschillende hoogten voor het loopvlak, de goot en de rand. De nieuwe doorsnede volgt het loopvlak van 250 naar 220 mm en neemt een schouder van 359 mm mee. De laagste lip bedraagt afgeleid 109 mm. De posities van de Ø80-doorvoer, de contour en de zijstroken zijn per elementmerk overgenomen. De lengteprofielen van de goten en driehoekige kolomzones blijven vereenvoudigd. Er zijn 15 van de 18 diktecontroles op de tekeningen binnen 0,1 mm. De drie resterende afwijkingen betreffen de 310 mm bij de kolommen. Het netto IFC-volume ligt per plaat 0,354 cm³ boven de afzonderlijke vlak- en profielintegratie met een wiskundig ronde doorvoer.

| Hoco-element | Productietekening m³ | IFC 0.7.0 m³ | IFC 0.8.0 m³ | Verschil 0.8.0 in liter |
|---|---:|---:|---:|---:|
| A01 | 8,045 | 7,904505485 | 8,001279463 | −43,721 |
| A04 | 7,593 | 7,41740486 | 7,527161838 | −65,838 |
| A06 | 6,76 | 6,628560485 | 6,727478556 | −32,521 |

[Herkomst van de Hoco-maten, aannamen en controlepunten](hoco.md) · [Machineleesbare reconstructie](hoco-details.json)

## Onderzoeksbasis en meetmethode

De inventaris omvat 431 productcatalogustypen, 125 Nederlandse en Belgische projectreferenties en productietekeningen, 226 overige projecten van producenten en 56 oorspronkelijke IFC-elementen. Bij 282 projectvermeldingen kende de bron alleen het plaattype. De editor is met die gevallen getest, de plaatvorm zelf kan uit die gegevens niet worden teruggewonnen. De voorgaande studie documenteert de bronselectie, de Zenodo-profielen en de loggiaplaten met luik. [Volledig onderzoek 0.6.0 → 0.7.0](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/tree/v0.7.0/research/praktijktoets) · [Krijnen en Hesselink](https://zenodo.org/records/5047709) · [Belgorod, blad 56](https://belbeton.ru/upload/iblock/b65/omtyy0ezq1jgsyiaykmfpb2ca1ov9htk.pdf#page=56)

Playwright opent elk ontwerp in Edge en leest de SVG's van de editor en het elementblad. Met de exportknop wordt het IFC opgeslagen. IfcOpenShell leest de driehoeken terug en de toets controleert de geslotenheid, oriëntatie, eenheden, nettovolume, massa, projectie en doorsneden. Doorsneden uit de mesh zijn polygonen met eventuele binnenringen. De verticale materiaaldikte is de som van alle intervallen met beton langs de meetlijn, ook wanneer een zijboring de lijn onderbreekt. Voor de Hi-Con-boringen is bovendien de maximale wederzijdse afstand van de volledige Y/Z-contour tot de bron vergeleken. [Browsermeting](../../scripts/praktijk-editor.cjs) · [Onafhankelijke IFC-meting](../../scripts/praktijktoets.py)

## Opnieuw uitvoeren

De vergelijkingsopdrachten hieronder gebruiken Edge, Node.js, Python 3.12 en uv. De vorige versie draait in een eigen werkmap met haar oorspronkelijke projectinvoer. De meetcontrole leest de twee sets IFC-bestanden vervolgens met dezelfde bronwaarden, coördinaten en toleranties.

~~~powershell
npm ci
git worktree add --detach ../open-precast-praktijk-070 v0.7.0
npm ci --prefix ../open-precast-praktijk-070
node ../open-precast-praktijk-070/scripts/praktijk-editor.cjs ../open-precast-praktijk-070/research/praktijktoets/voorbeelden.json dist/praktijk-070
node scripts/praktijk-editor.cjs research/praktijktoets/voorbeelden.json dist/praktijk-080
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijktoets.py research/praktijktoets/voorbeelden.json dist/praktijk-070 --report dist/praktijk-070/remeting.json
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijktoets.py research/praktijktoets/voorbeelden.json dist/praktijk-080 --report research/praktijktoets/resultaten.json
uv run --python 3.12 python scripts/praktijk-vergelijk.py dist/praktijk-070/remeting.json research/praktijktoets/resultaten.json research/praktijktoets/vergelijking.json --versions 0.7.0 0.8.0
uv run --python 3.12 python scripts/praktijkrapport.py research/praktijktoets
~~~

De primaire bron-IFC's zijn via de oorspronkelijke URL's in de inventaris beschikbaar. Plaats ze onder de originele bestandsnamen in `dist/bronifc`. De meetroutine controleert bij ieder bestand de SHA-256-hash en het elementnummer vóór de reconstructie. De drie Hoco-invoeren worden uit de afzonderlijke tekeningstudie overgenomen.

~~~powershell
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijk-bronifc.py dist/bronifc research/praktijktoets/hicon-ifc.json dist/gemeten-bronnen.json
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijk-details.py dist/bronifc research/praktijktoets/voorbeelden.json research/praktijktoets/details.json --update-inventory
~~~
