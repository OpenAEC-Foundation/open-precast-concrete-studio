# Open Precast Concrete Studio 0.7.0 voor Windows

Sluit de app en voer **Open-Precast-Concrete-Studio-0.7.0-windows-x64-setup.exe** uit. Je kunt je bestaande platen en werkversies openen.

- Teken ronde doorvoeren, rechthoekige sparingen en uitsparingen die aan de rand open zijn. De sparingen zijn zichtbaar in bovenaanzicht, doorsnede, elementblad en IFC.
- Voeg langs een deel van de gevelzijde of vrije rand een verdikking of uitsparing toe. Kies boven- of onderzijde, recht of schuin, randafstand en begin- en eindmaat. Voor een opgemeten plaat kun je ook het bovenprofiel met Y/Z-punten invoeren.
- Kies in **Doorsnede** de X-positie. Open voorbeeld **BP-T01** en vergelijk X = 100 mm bij de trekstangaansluiting met X = 1.100 mm in het midden. [Bewerkbaar voorbeeld](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/v0.7.0/examples/BP-T01.opc.json)

Dezelfde 838 praktijkvoorbeelden zijn opnieuw getest. Van 837 geëxporteerde IFC-platen zijn de geometrie en hoeveelheden teruggelezen. Voor 62 platen konden extra details aan de bron worden ontleend.

| Vergelijking met de bron | 0.6.0 | 0.7.0 |
|---|---:|---:|
| Dikte binnen 0,1 mm in de middensnede | 153/254 | 242/254 |
| Dikte binnen 0,1 mm bij aanvullende meetpunten | 118/324 | 320/324 |
| Betonvolume binnen 0,51 liter | 9/254 | 54/254 |
| Betonvolume binnen 1% | 27/254 | 75/254 |

Bij 59 platen is het volume dichter bij de bron gekomen. Bij drie Lisse-balkons was het uitgangsvolume al te klein en vergrootte de gedocumenteerde HWA-doorvoer de afwijking met 1,18 liter per plaat. Voor de overige 192 bekende bronvolumes bleef het verschil gelijk. Eén referentie van 18 m overschrijdt de invoergrens voor één plaat. [Meetmethode en brongegevens](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/tree/v0.7.0/research/praktijktoets)

Het HTML-rapport bij deze release kun je downloaden en offline doorzoeken. De ZIP bevat de webeditor, voorbeelden en meetgegevens. De SHA-256-controlesommen staan in `SHA256SUMS.txt`. De Windows-installer gebruikt WebView2 en heeft geen Authenticode-handtekening.
