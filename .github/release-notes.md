# Open Precast Concrete Studio 0.10.0 voor Windows

Sluit de app en voer **Open-Precast-Concrete-Studio-0.10.0-windows-x64-setup.exe** uit. Bestaande ontwerpen en lokale werkversies blijven beschikbaar.

Bij **Getypeerde randdetails** kies je per zijde een standaardrand, metselwerkopstand of kozijnsponning. De opstand en sponning kunnen op hetzelfde traject een ondersprong krijgen. Alle maten zijn instelbaar. Gelijke details met gelijke maten sluiten op een rechte hoek aan zonder dubbel beton te tellen. Bij strijdige details meldt de editor welke hoek niet aansluit en blokkeert de export.

Het bovenaanzicht, de doorsnede, de 3D-weergave en de IFC4 volgen hetzelfde betonlichaam. Een test met twee gekoppelde kozijnsponningen en ondersprongen geeft **0,924902 m³**. IfcOpenShell heeft de geëxporteerde gesloten shell en dit volume onafhankelijk bevestigd. De Windows-installatietest tekent ook zelf zo'n detail en leest de IFC terug. [Bewerkbaar hoekvoorbeeld](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/v0.10.0/examples/BP-VEBO-D01.opc.json)

De vijf keuzen volgen de [VEBO Revit-handleiding](https://www.vebo.nl/hubfs/8.%20Vebo/Vebo%20-%20Downloads/Revit-Handleiding-Balkonconcept.pdf). De handleiding schrijft geen vaste maten voor deze app voor. Fabrikantspecifieke hoekstukken, wapening en verbindingen blijven projectengineering. [Onderzoek en modelgrenzen](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/v0.10.0/docs/vebo-onderzoek.md)

De bestaande 838 praktijkvoorbeelden zijn opnieuw getoetst. De ZIP bevat de offline webeditor, voorbeelden en meetgegevens. De SHA-256-controlesommen staan in `SHA256SUMS.txt`. De Windows-installer gebruikt WebView2 en heeft geen Authenticode-handtekening.
