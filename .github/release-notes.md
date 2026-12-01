# Open Precast Concrete Studio 0.8.0 voor Windows

Sluit de app en voer **Open-Precast-Concrete-Studio-0.8.0-windows-x64-setup.exe** uit. Je kunt je bestaande ontwerpbestanden en werkversies openen.

Met **Zijboring toevoegen** teken je een horizontale zeskant vanaf een kopkant. Geef het hart in Y en Z, de boordiepte en de maat over de punten op. De boring is zichtbaar op de tekening, het elementblad en in de IFC. Bij kruising met een verticale sparing telt de overlap één keer mee in het netto betonvolume.

In voorbeeld **BP-T01** loopt de snede op X = 100 mm door de trekstangsparing en op X = 200 mm door de zeskant. De zijboringen uit de Basic- en Comfort-Line-IFC zijn op twaalf snijposities met de bron vergeleken. Na verwerking resteert bij de Basic Line 0,034 liter en bij de Comfort Line 0,051 liter volumeverschil. Dit komt overeen met vier respectievelijk zes kleine verticale blinde gaten in de bronmodellen. [Bewerkbaar Hi-Con-voorbeeld](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/v0.8.0/examples/BP-T01.opc.json)

Voor de balkons van **De Waterkanten in Lisse** zijn de loopvlakhelling, goot, rand en insprongen uit de tekeningen overgenomen. Alle drie komen nu binnen 1% van het door Hoco opgegeven volume. De afwijking bedraagt nog 43,7 liter bij A01, 65,8 liter bij A04 en 32,5 liter bij A06. Bij de kolom is de driehoek van 310 mm lokaal vereenvoudigd. [Hoco-tekeningen, aannamen en volumebalans](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/v0.8.0/research/praktijktoets/hoco.md)

| Vergelijking met de oorspronkelijke bron | 0.7.0 | 0.8.0 |
|---|---:|---:|
| Dikte binnen 0,1 mm in de middensnede | 242/254 | 242/254 |
| Dikte binnen 0,1 mm op aanvullende meetpunten | 335/400 | 387/400 |
| Binnencontour van de horizontale boringen | 0/12 | 12/12 |
| Betonvolume binnen 0,51 liter | 54/254 | 56/254 |
| Betonvolume binnen 1% | 75/254 | 78/254 |

Van de 838 voorbeelden konden er 837 worden geëxporteerd. De 2.743 sneden in scherm en afdrukblad komen overeen met de dwarsdoorsneden van de heropende IFC-bestanden. Eén referentie van 18 m overschrijdt de lengte voor één element. Het HTML-rapport bij de release bevat de resultaten per voorbeeld. [Meetmethode en onderzoeksbestanden](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/tree/v0.8.0/research/praktijktoets)

De ZIP bevat de offline webeditor, voorbeelden en meetgegevens. De SHA-256-controlesommen staan in `SHA256SUMS.txt`. De Windows-installer gebruikt WebView2 en heeft geen Authenticode-handtekening.
