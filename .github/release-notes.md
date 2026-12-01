# Open Precast Concrete Studio 0.11.2 voor Windows

Deze versie voegt een updatecontrole en melding in de Windows-app toe. Met **Updates controleren** kun je handmatig controleren. Bij een nieuwe release bewaart **Bijwerken** je lokale werkversie, downloadt de installer van de officiële GitHub-release, controleert de SHA-256 en opent de Windows-installer.

Voor deze eerste overgang moet je versie 0.11.2 nog eenmalig [zelf installeren](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/latest): versie 0.10.0 en ouder bevatten geen updatecontrole. Vanaf 0.11.2 verschijnt de melding voor een volgende release automatisch. De update vereist internet; ontwerpen, doorsneden en IFC-export werken offline. Ook na een tijdelijke terugkeer naar 0.10.0 blijven de nieuwere werkversies beschikbaar.

De bovenbalk gebruikt nu het officiële OpenAEC-symbool. Inter, Space Grotesk en JetBrains Mono worden lokaal met de app meegeleverd. Kleuren, componenthoeken en de accentlijn zijn afgestemd op het [OpenAEC-stylebook](https://github.com/OpenAEC-Foundation/OpenAEC-style-book). De OpenAEC Blueprint-tokens blijven de lichte en donkere werkruimte sturen.

De bestaande 838 praktijkvoorbeelden en IFC4-volumetests zijn opnieuw uitgevoerd. De Windows-installatietest controleert de updateknop, het herstel van werkversies en de IFC-export. De ZIP bevat de offline webeditor en voorbeelden; `SHA256SUMS.txt` bevat de controlesommen.
