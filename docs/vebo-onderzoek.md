# VEBO-balkonconcept en Open Precast Concrete Studio

Onderzocht op 1 december 2026 aan de hand van de actuele productpagina, de handleiding van de Revit-family (versie 09/2024), de productpagina voor balkons en de openbare download.

## Wat VEBO daadwerkelijk beschrijft

VEBO biedt een standaardbalkonconcept met vrije lengte, diepte en dikte. Hun Revit-tool kent drie basisvormen: standaard, eenzijdig inpandig en tweezijdig inpandig. Het loopvlak is vlak en de plaat krijgt een gevormde **ringgoot**. De aansluiting per zijde kan een standaardrand, kozijnsponning of metselwerkopstand bevatten. Volgens de handleiding bestaat ook een opstand of sponning met sprong aan de onderzijde. De start en lengte van elk randdetail zijn parameters. VEBO schrijft voor dat de details op hoeken op elkaar aansluiten. [VEBO balkonconcept](https://www.vebo.nl/balkonconcept) · [VEBO Revit-handleiding, pagina 1–3](https://www.vebo.nl/hubfs/8.%20Vebo/Vebo%20-%20Downloads/Revit-Handleiding-Balkonconcept.pdf)

De Revit-handleiding noemt `NLRS_C_breedte`, `NLRS_diepte` en `NLRS_C_dikte` als hoofdmaten. De opgegeven `det_R02_start` en `det_R02_lengte` zijn voorbeelden van de segmentparameters. De handleiding onderscheidt de geometrische weergave op Fine/Medium en Coarse. Dat maakt een inspectie van een werkelijke geëxporteerde IFC nodig voordat we de inhoud of details als referentievolume kunnen gebruiken. [VEBO Revit-handleiding, pagina 1](https://www.vebo.nl/hubfs/8.%20Vebo/Vebo%20-%20Downloads/Revit-Handleiding-Balkonconcept.pdf#page=1)

VEBO noemt voor balkons onder meer ophanging via Isokorf, achterafmontage en oplegging op staal of kolommen. Voor de uitvoering geeft VEBO aan dat engineering op projectniveau nodig is. Dit zijn afzonderlijke constructieve keuzes naast de vorm van het betonlichaam. [VEBO balkons](https://www.vebo.nl/balkons)

## Vergelijking met de huidige editor

| Onderdeel | VEBO-concept | Editor na deze uitbreiding |
|---|---|---|
| Hoofdmaten | Parametrische breedte, diepte, dikte | Aanwezig, inclusief variabele dikte en ingemeten bovendoorsnede |
| Basisvorm | Standaard, eenzijdig en tweezijdig inpandig | Rechthoek, eenzijdige en tweezijdige rechte inspringing met één instelbare contourmaat; daarnaast afgeschuinde hoek en trapezium |
| Afwatering | Ringgoot rond het loopvlak | Rechthoekige ringgoot met instelbare randafstand, breedte en diepte, ook rond de inpandige contouren; de HWA-reservering staat op de bodem van de vrije-randstrook |
| Randdetails | Meerdere afzonderlijke trajecten op elk van vier zijden, met hoekstukken | Getypeerde trajecten op vier zijden met gecontroleerde aansluiting op rechte hoeken; daarnaast vrije plaatselijke profielen. Fabrikantspecifieke hoekvormen ontbreken |
| Kozijn- en metselwerkdetail | Sponning, opstand en onderzijde-sprong in combinaties | Vijf detailkeuzes: standaardrand, metselwerkopstand, kozijnsponning en beide met gekoppelde ondersprong |
| BIM | Revit-family met verschillende detailniveaus | Eén IFC4-betonlichaam met eigenschappen en hoeveelheden |

De ringgoot, de twee inpandige contouren en rechte kopkantprofielen zijn geometrisch in de editor, doorsnede, tekeningen en IFC verwerkt. De ringgoot kan ook om een inpandige contour lopen. Er wordt één gesloten betonlichaam geëxporteerd; de berekende uitsparing en het IFC-volume worden onafhankelijk met IfcOpenShell getoetst. De goot krijgt rechte hoekovergangen.

De vijf keuzes voor getypeerde randtrajecten zijn nu ook beschikbaar. De standaardrand verandert het beton niet. Een metselwerkopstand voegt bovenaan beton toe; een kozijnsponning neemt bovenaan beton weg. Beide kunnen dezelfde trajectgrenzen met een neerwaartse sprong aan de onderzijde delen. De gebruiker voert alle breedtes en hoogtes zelf in. Gelijke detailtypen met gelijke maten delen op een rechte hoek één betongeometrie zonder dubbeltelling. Verschillende typen of maten op een overlappende hoek worden geweigerd. De VEBO-handleiding geeft deze keuzen en hoekregels, maar geen vaste maten voor onze parametrische uitvoering. Fabrikantspecifieke hoekstukken, wapening en verbindingen zijn nog niet gemodelleerd. Het profiel blijft daarom een ontwerpvergelijking en geen claim van een VEBO-conforme productietekening.

In de praktijktoets zitten twaalf VEBO-projectpagina's (P0562–P0573). Die pagina's geven onvoldoende individuele maatvoering om een van de twaalf betonlichamen of volumes onafhankelijk na te rekenen. De bestaande test opent en exporteert voor deze gevallen een generiek ontwerp. De nieuwe toetsgevallen controleren exact de rechthoekige ringgoot en beide inspringingen, zonder bronvolume van VEBO te veronderstellen.

De praktijktoets is na de uitbreiding opnieuw uitgevoerd. Alle 838 dossiers hebben exact dezelfde uitkomst per geval als de opgeslagen 0.8.0-meting: 837 geslaagde IFC-exports, één geweigerde plaat van 18 m, 56 van 254 bronvolumes binnen 0,51 liter en 78 van 254 binnen 1%. De nieuwe VEBO-testgevallen zijn aanvullende, analytisch nagemeten geometrievoorbeelden.

## Openbare BIM-bestanden en meetbasis

De VEBO-downloadpagina verwijst naar de *Revit Handleiding Balkonconcept 2024* en de *Revit Plugin Balkonconcept 2024*. Het ZIP-bestand van de plugin bevat een BouwConnect-installatiepakket met componenten. Bij inspectie van de ZIP-inhoud is geen afzonderlijke `.rfa` of `.ifc` aangetroffen. VEBO vermeldt wel dat IFC-, CAD- en PDF-informatie beschikbaar is. Er is in deze onderzoeksronde geen vrij downloadbaar, maatvast VEBO-balkon-IFC met een controleerbaar bronvolume verkregen. Een volumeclaim tegenover VEBO zou daarmee ongefundeerd zijn. [VEBO downloads](https://www.vebo.nl/service/revit-plugin) · [VEBO balkonconcept](https://www.vebo.nl/balkonconcept)

Voor een bronvergelijking zijn per uitvoering nodig: een VEBO-IFC of productietekening, de drie hoofdmaten, de doorsnede van de ringgoot en HWA, het segmentregister voor alle vier randen, de vorm van de hoekovergangen en de betekenis van het opgegeven volume. Daarmee kunnen de plattegrond, sneden en de IFC-hoeveelheid onafhankelijk op dezelfde manier worden getoetst als bij Hi-Con en Hoco.
