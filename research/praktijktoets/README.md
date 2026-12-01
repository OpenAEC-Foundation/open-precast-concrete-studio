# Praktijktoets prefab balkon- en galerijplaten

Op 1 december 2026 zijn 838 openbare voorbeelden door Open Precast Concrete Studio 0.6.0 gehaald. Daarvan leverden 837 een IFC-bestand op. Bij elk van die 837 kwamen de maatvoering van het bovenaanzicht, de doorsnede A–A en het betonvolume in de editor overeen met de geëxporteerde plaat. Er waren 254 onafhankelijke bronvolumes beschikbaar. Bij 27 daarvan lag de export binnen 1% van de bronwaarde. De uitkomst per voorbeeld is te doorzoeken in het rapport. [Open het offline rapport](rapport.html) · [Voorbeelden en projectinvoer](voorbeelden.json) · [Meetresultaten](resultaten.json)

| Herkomst van het voorbeeld | Aantal | Wat de bron bijdraagt |
|---|---:|---|
| Productcatalogi van fabrieken en leveranciers | 431 | Afzonderlijke productcodes met lengte, breedte, hoogte en massa. 195 tabelrijen geven ook een volume, 35 twee verschillende plaatdikten. De 431 typen hebben 167 combinaties van buitenmaten. |
| Nederlandse en Belgische projecten en productietekeningen | 125 | Projecttoepassing, soms details of een maat. Drie Hoco-productietekeningen voor De Waterkanten geven ook het betonvolume per elementmerk. |
| Andere projecten van producenten | 226 | Benoemde projecten met de door de producent gedocumenteerde kenmerken. Het aantal geleverde exemplaren op een projectpagina telt als één brongeval. |
| Oorspronkelijke BIM-elementen | 56 | 43 maatsets in de Nederlandse IFC-dataset van Krijnen en Hesselink, 3 bij Multicom en 10 gepubliceerde Hi-Con-productmodellen. De brongeometrie is onafhankelijk uitgelezen. |

Elke rij bevat een bronlink en een elementmerk, projectnaam of model-ID. De 838 voorbeelden omvatten 806 balkon- en 32 galerijgevallen. Bij 282 projectvermeldingen bevat de vastgelegde bron alleen het elementtype als bruikbare invoer. Deze zijn via dezelfde editorroute geopend en geëxporteerd. De vorm van een gebouwd element kan daarmee nog niet worden gereconstrueerd. Over de volledige set komen 249 verschillende combinaties van geometrische invoervelden voor. [Hi-Con-projecten](https://www.hi-con.dk/cases/) · [Nederlandse BIM-bronbestanden](https://zenodo.org/records/5047709)

## Uitkomsten met een onafhankelijke bronmaat

| Vergelijking | Binnen de gekozen meetgrens |
|---|---:|
| Lengte en diepte van exporteerbare platen, 0,1 mm | 493 van 493 lengtes en 494 van 494 dieptes |
| Totale hoogte van de betonvorm, 0,1 mm | 487 van 487 |
| Dikke en dunne zijde, 0,1 mm | 35 van 35 per zijde |
| Dikte op een bepaalde plaats in de middendoorsnede van een bron-IFC, 0,1 mm | 153 van 254 meetpunten |
| Netto geprojecteerd oppervlak van bron-IFC, 0,00001 m² | 29 van 56 |
| Bronvolume uit tabel, tekening of IFC, 0,00051 m³ (0,51 liter) | 9 van 254 |
| Dezelfde bronvolumes, relatief verschil maximaal 1% | 27 van 254 |

De grenzen hierboven zijn meetcriteria voor deze softwareproef. Bij een catalogusvolume geldt de betekenis die de leverancier aan zijn kolom geeft. De oorspronkelijke kolomtitel is waar beschikbaar opgeslagen onder `quantityBasis`. Het brongewicht is ter identificatie vastgelegd. Voor de modelmassa toetst het script de opgegeven modeldichtheid maal het gemeten meshvolume. De dichtheid en eventuele wapening van een geleverd product vragen afzonderlijke brongegevens.

- **Hi-Con**. De 70 diktemetingen in de middensnede van de tien productmodellen kloppen. Bij acht komt ook het volume binnen 0,51 liter overeen. De twee trekstangvarianten geven met hetzelfde middenprofiel circa 1,17 en 1,18 liter meer beton in de editor. Lokale geometrie buiten de snede telt mee in het werkelijke volume. [Productmodellen en IFC-downloads](https://www.hi-con.com/nl/producten/concept-balkons/)
- **Loggiaplaat met luik**. De fabriek tekent een plaat van 2.380 × 1.490 × 220 mm met een doorgang van 600 × 600 mm. Als volle rechthoek levert de editor 0,780164 m³. Het gat neemt 0,079200 m³ in. Het netto resultaat van 0,700964 m³ rondt af op de gepubliceerde 0,701 m³. De 14 tabeltypen uit deze serie zijn afzonderlijk opgenomen. [Productietekening en fabriekstabel, blad 56](https://belbeton.ru/upload/iblock/b65/omtyy0ezq1jgsyiaykmfpb2ca1ov9htk.pdf#page=56)
- **De Waterkanten, Lisse**. Bij A01, A04 en A06 is de berekeningsdikte van 235 mm als vlakke benadering gebruikt, met een schematische langsgoot. Voor A01 geeft dat 7,905690 m³ tegenover 8,045 m³ op de productietekening. De onderschatting voor A04 is 0,17441 m³ en voor A06 is die 0,13026 m³. De tekeningen bevatten lokale randdetails en HWA-doorvoeren. [A01](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=51) · [A04](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=74) · [A06](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=95)
- **Kalvebod Brygge 32**. De bron vermeldt balkons van 18 m. De invoer als één plaat gaf de verwachte melding voor de maximale lengte van 12 m. De bron laat de indeling in afzonderlijke stort- of montage-elementen open. De exacte projectpagina staat bij P0637 in het rapport.

## Hoe de vergelijking werkt

1. De openbare bronnen leveren een elementtype en eventuele maten, kenmerken en sneden. De inventory bewaart de brongegevens los van de concrete projectinvoer. Een gat, gebogen rand, holle kern of balkondak wordt alleen genoemd als de bron het beschrijft. Identieke maatsets uit herhaalde exemplaren op verschillende bouwlagen van dezelfde IFC-bron worden samengevoegd. De tien afzonderlijk gepubliceerde Hi-Con-aansluitingen behouden hun productidentiteit. De producenten blijven eigenaar van hun oorspronkelijke tekeningen.
2. De invoer gebruikt de beschikbare buitenmaten. Bij twee einddikten is voor de test een lineair verloop gekozen. Bij een omhullende hoogte als enig verticaal gegeven is een volle plaat met die hoogte beproefd. Bij een project zonder maten gebruikt de proef 3.200 × 1.600 × 180 mm als testinvoer. Goot, afschot, opstand en waterhol zonder bronmaat gebruiken de standaardmodelmaat. De proef legt één langsgoot aan de vrije rand en één opstand aan de gevel indien deze kenmerken zijn geselecteerd. Een HWA- of hekwerkaanduiding in de app is een reservering. Maat, richting en positie van deze aannamen staan niet vast door een foto.
3. Playwright opent elk ontwerp in Edge via het bestandsscherm, leest de SVG van het zichtbare doorsnedevenster en het afdrukblad en downloadt de IFC met de exportknop. IfcOpenShell leest de driehoeken terug. Uit die driehoeken volgen onafhankelijk het volume, de plattegrond en de snede halverwege de plaatlengte. De toets controleert ook geslotenheid, oriëntatie, eenheden, elementmerk en IFC-hoeveelheden. De grootste afstand tussen getekende en geëxporteerde contour was 0,000294 mm in plan en 0,000114 mm in doorsnede.
4. De referentiemeting in de bron-IFC gebruikt het geprojecteerde betonoppervlak en verticale snijlijnen door de driehoeken van het geselecteerde element. Voor Hi-Con is het grootste afzonderlijke betonlichaam gebruikt. De overige referenties gebruiken de assen van de kleinste omschreven rechthoek. Een meetpunt met meerdere lagen of zonder een eenduidige dikte telt alleen mee wanneer de bron twee eenduidige snijhoogten heeft. Elke BIM-rij bewaart onder meer de bron-URL, bestands-hash en het IFC-elementnummer. [Onderzoeksdataset van Krijnen en Hesselink, CC BY 4.0](https://zenodo.org/records/5047709) · [Schependomlaan](https://github.com/openBIMstandards/Archive-DataSetSchependomlaan)

## Opnieuw uitvoeren

Voer vanaf de hoofdmap met Edge, Node.js en uv de volgende opdrachten uit. Elke geslaagde proef bewaart zijn eigen IFC in de uitvoermap. Het HTML-rapport kan als los bestand worden geopend.

```powershell
npm ci
node scripts/praktijk-editor.cjs research/praktijktoets/voorbeelden.json dist/praktijktoets
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijktoets.py research/praktijktoets/voorbeelden.json dist/praktijktoets --report research/praktijktoets/resultaten.json
uv run --python 3.12 python scripts/praktijkrapport.py research/praktijktoets
```

De bronmeting voor de 56 BIM-gevallen is afzonderlijk herhaalbaar. Download de originele IFC-bestanden van de URL's in de inventory en behoud hun bestandsnamen. Gebruik voor Schependomlaan het bestand `MULTICOM-balkons.ifc`. De Hi-Con-bestandslijst bevat de bestandsnaam, producttitel en originele fabrikant-URL.

```powershell
uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with shapely python scripts/praktijk-bronifc.py dist/bronifc research/praktijktoets/hicon-ifc.json dist/gemeten-bronnen.json
```
