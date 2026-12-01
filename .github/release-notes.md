# Open Precast Concrete Studio 0.9.0 voor Windows

Sluit de app en voer **Open-Precast-Concrete-Studio-0.9.0-windows-x64-setup.exe** uit. Bestaande ontwerpbestanden en lokale werkversies blijven beschikbaar.

De VEBO-vergelijking heeft drie nieuwe geometrische mogelijkheden opgeleverd:

- **Ringgoot rondom de plaat**, ook bij een inpandige contour, met instelbare afstand tot de buitenrand, breedte en diepte. De HWA-reservering ligt op de bodem van de gootstrook aan de vrije rand. Bij een te lage of ontbrekende buitenlip verschijnt een waarschuwing.
- **Eenzijdig en tweezijdig inpandige contouren** met een instelbare rechte inspringing.
- **Plaatselijke rechte randprofielen op beide kopkanten**, naast de bestaande profielen langs gevel en vrije rand. Begin en einde worden op de kopkant als Y vanaf de gevel gemeten.

Doorsneden, bovenaanzicht, betonvolume en IFC4 gebruiken dezelfde geometrie. IfcOpenShell heeft de geëxporteerde gesloten betonlichamen en hun volumes onafhankelijk getoetst: 0,9084 m³ voor het ringgootvoorbeeld, 0,9054 m³ voor de eenzijdige en 0,8892 m³ voor de tweezijdige inspringing. Dit zijn controleontwerpen, geen uit VEBO afgeleide bronmaten. [Onderzoek en beperkingen](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/v0.9.0/docs/vebo-onderzoek.md)

De 838 praktijkvoorbeelden uit versie 0.8.0 zijn opnieuw door de editor en IfcOpenShell gehaald. Alle uitkomsten per geval zijn gelijk aan de vorige meting: 837 IFC-exports slagen; één plaat van 18 m valt buiten het toegestane bereik. Twaalf VEBO-projectvermeldingen bevatten onvoldoende maten en bronvolume voor een onafhankelijke VEBO-volumeclaim. Gekoppelde VEBO-randdetailtypen en hoekstukken blijven projectengineering.

De ZIP bevat de offline webeditor, voorbeelden en meetgegevens. De SHA-256-controlesommen staan in `SHA256SUMS.txt`. De Windows-installer gebruikt WebView2 en heeft geen Authenticode-handtekening.
