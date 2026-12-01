# De Waterkanten in Lisse · balkonplaten A01, A04 en A06

De tekening van Hoco geeft voor balkon A01 een betonvolume van 8,045 m³. De vlakke plaat uit versie 0.7.0 gaf 7,904505 m³. De rand die de gevelsteen en de borstwering draagt, heeft een hoge schouder met daarbuiten een lage opleglip. Samen met de goten en de zijranden bepaalt deze vorm het grootste deel van het verschil. Versie 0.8.0 meet 8,001279 m³. [Hoco, vormblad A01](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=51) · [VOCON, gerealiseerd randdetail en berekeningsbasis, blad 16](https://open.lisse.nl/wp/files/2026/04/028.-FW-539-.-BL-VDV-520576-v3-Notitie_beschouwing_constructieve_veiligheid_balkonconstructie_Lisse-geanonimiseerd.pdf#page=16)

| Element en productietekening | Buitenmaten beton (mm) | Titelblok (m³) | IFC 0.7.0 (m³) | IFC 0.8.0 (m³) | Afwijking 0.8.0 |
|---|---:|---:|---:|---:|---:|
| [A01, blad 51](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=51) | 9.170 × 3.675 | 8,045 | 7,904505 | 8,001279 | −43,72 L (−0,54%) |
| [A04, blad 74](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=74) | 8.605 × 3.675 | 7,593 | 7,417405 | 7,527162 | −65,84 L (−0,87%) |
| [A06, blad 95](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=95) | 7.690 × 3.675 | 6,760 | 6,628560 | 6,727479 | −32,52 L (−0,48%) |

## Maten en interpretatie

- **Rekendikte en loopvlak.** Hoco noemt 235 mm als gemiddelde dikte voor de eindige-elementenberekening en 215 mm als minimale hoogte ter plaatse van de kolommen na controle op pons. De productietekeningen vermelden 250 mm bij de gevelzijde van het gewafelde loopvlak en 220 mm bij de voorste goot. De maatkettingen plaatsen de loopvlakgrenzen van de middensnede op 250 en 3.198 mm uit de gevel. Daartussen is een rechte helling aangenomen. Voor de eerste 250 mm is de achterste loopvlakdikte doorgezet. De terugliggende stroken bij deuren en aansluitingen hebben op deze bladen geen volledige verticale maatvoering. [Hoco, rekenuitgangspunten en revisieopmerking, blad 50](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=50)
- **Voorrand.** De tekening geeft een totale hoogte van 359 mm. In het gerealiseerde detail staan de maten 1.000 en 750 mm vanaf dezelfde bovenzijde van de borstwering naar de twee betonnen oplegniveaus. Dat levert een hoogteverschil van 250 mm en een buitenlip van 109 mm. De breedte van die lip is 115 mm, afgelezen uit de aanzichten en gecontroleerd tegen het randdetail. Vanaf de buitenkant liggen de overige profielovergangen op circa 300, 340 en 445 mm, geschaald op de maat 3.675 mm in de oorspronkelijke scan. De maat 477 mm tot het loopvlak is op de productietekening bemaat. De voegen en afrondingen tussen de schouders zijn vereenvoudigd tot rechte lijnen. [VOCON, uitgevoerd detail bij de kolom op 425 mm van de rand, blad 16](https://open.lisse.nl/wp/files/2026/04/028.-FW-539-.-BL-VDV-520576-v3-Notitie_beschouwing_constructieve_veiligheid_balkonconstructie_Lisse-geanonimiseerd.pdf#page=16)
- **Goten en afvoer.** Op A01 en A04 verloopt de voorste goot van 175 naar 215 mm betondikte, op A06 in omgekeerde richting. Voor de rechte lengte gebruikt het model de gemiddelde bodemdikte van 195 mm. Op de aansluitende zijgoten staan respectievelijk 160/175 en 200/215 mm. De rechte zijstroken gebruiken de gemiddelde bodemdikte en voor de schuine wanden een strook met de gemiddelde hoogte. A06 heeft aan de linkerzijde de expliciete aanduiding *zonder goot*. De doorvoer van Ø80 zit bij alle merken op 300 mm uit de betonnen gevelrand en 415 mm uit de zijrand, bij A06 vanaf rechts. Het plaatmodel volgt de op het vormblad getekende positie. [Hoco, A04](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=74) · [Hoco, A06](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=95)
- **Buitencontour.** De knooppunten en het domeinoppervlak in de berekening bevestigen de insprongen in het beton. A04 mist aan de achterhoek 115 × 215 mm. A01 en A06 hebben een zijrand die 115 mm terugspringt over 1.450 mm en vervolgens 215 mm over nog 265 mm. De overeenkomstige domeinoppervlakken vóór de HWA zijn 33,476, 31,599 en 28,037 m². Voor A01 en A06 gebruikt het plaatmodel één randuitsparing van 115 × 1.715 mm. De extra sprong van 100 × 265 mm blijft als oppervlakteverschil van 0,0265 m² zichtbaar. Uitstekende stalen kokers en het EPS liggen buiten de betoncontour. [Knooppunten en domein A01](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=54) · [A04](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=77) · [A06](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=98)

## Volumebalans

De tabel geeft de geometrische opbouw in liters. De eerste correctie vult de schematische goot en Ø80 uit versie 0.7.0 terug tot een vlakke rechthoek van 235 mm. Daarna wordt het opgemeten profiel opgebouwd. De laatste twee aftrekken snijden door de werkelijke lokale dikte. De bronvolumes zijn pas na het opbouwen vergeleken.

| Stap in liters | A01 | A04 | A06 |
|---|---:|---:|---:|
| Vertrekpunt 0.7.0 | 7.904,51 | 7.417,40 | 6.628,56 |
| Terug naar rechthoek 235 mm | +14,94 | +14,09 | +12,72 |
| Loopvlak met afschot, doorgezet tot de randen | −31,22 | −29,30 | −26,18 |
| Goot, schouder en lip aan de voorzijde | +111,92 | +105,02 | +93,86 |
| Afwijkend profiel aan beide zijden samen | +23,49 | +23,49 | +40,88 |
| Insprong bij de gevel | −21,50 | −2,70 | −21,50 |
| Ronde doorvoer Ø80 | −0,85 | −0,85 | −0,85 |
| **Berekend netto** | **8.001,28** | **7.527,16** | **6.727,48** |

Bij A01 voegt de hoge, 185 mm brede strook aan de voorzijde circa 235,81 liter toe ten opzichte van een doorgetrokken vloer van 220 mm. De lage lip haalt circa 117,06 liter weg. De gootbodem en de schuine zijden maken het saldo van de voorrand 111,92 liter. Het vlakke model miste zowel de hoge als de lage delen van dit profiel.

## Welke verschillen zijn nog zichtbaar?

Op de vormbladen buigt de goot diagonaal om de voorste kolommen. Het driehoekige betondeel op het hoekdetail met de aanduiding 310 mm loopt in de huidige 3D-reconstructie door als rechte goot. Op het kolompunt, 425 mm uit beide randen, meet de IFC daardoor 195 mm. Het verschil van 115 mm op die drie lokale controlepunten is een aantoonbare bron van onderschatting. De tekeningen tonen daarnaast plaatselijke gevelaansluitingen en een tweede afschotvlak bij A01 en A04. De openbare bladen leggen de bijbehorende volumebijdragen onvoldoende vast om de resterende 32,52 tot 65,84 liter volledig aan één detail toe te schrijven. Ook zijn de 7 × 7 mm vellingkanten en het waterhol aan de onderzijde niet afzonderlijk ingevoerd. Voor een exacte aansluiting is de volledige vormdoorsnede per verwezen detail en per revisie nodig. [Productietekening A01](https://open.lisse.nl/wp/files/2026/04/008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf#page=51) · [Latere vormtekening W3549, revisie F, genoemd door Croes](https://open.lisse.nl/wp/files/2026/04/050.-T.a.v.-5.1.2.e-BL-Brief-gem-Lisse-betreffende-balkonbeglazing-app-complex-De-Waterkanten-geanonimiseerd.pdf#page=6)

## Controle herhalen

Met de onderstaande opdracht kun je de invoer en liters zelfstandig uit de vastgelegde maten reconstrueren. De SHA-256-controle voor beide PDF's is optioneel. Het script integreert de dwarsdoorsnede, de lokale profielen, de planinsprong en de twee cirkelsegmenten van de afvoer. In de drie IFC-exports verschilt deze onafhankelijke integraal telkens minder dan 0,0004 liter van de gemeten driehoeksgeometrie. De drie exportproeven met Edge leverden samen 97 snedestations op. Alle sneden kwamen overeen op het scherm, het elementblad en in de IFC. Van de 18 controlepunten uit de Hoco- en VOCON-tekeningen kwamen er 15 binnen 0,1 mm overeen. [Invoer en controlepunten](hoco-details.json) · [Reconstructiescript](../../scripts/praktijk-hoco.py)

```powershell
uv run --python 3.12 python scripts/praktijk-hoco.py --balance
```
