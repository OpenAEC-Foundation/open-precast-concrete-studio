# Open Precast Concrete Studio 0.13.0 voor Windows

Rechthoekige sparingen kunnen nu een instelbare roostersponning krijgen. De vier oplegstroken zijn onderdeel van de plaatgeometrie; hun aftrek verschijnt in de doorsnede, het betonvolume en de IFC4-export.

Je kunt een indicatief raster van langs- en dwarswapening en schematische Schöck Isokorf T/XT K-E of Q-E modules toevoegen. De 3D-knop **Toon inbouwdelen** laat de staven en thermische modules vrij zien; de snijbox werkt ook op die weergave. IFC4 exporteert de plaat als `IfcSlab`, de staven als `IfcReinforcingBar` en de modules als `IfcDiscreteAccessory`. Het betonvolume blijft afzonderlijk.

Deze objecten dienen voor coördinatie. De constructeur en producent moeten de draagkracht, verankering, bijlegwapening, dekking en productkeuze uitwerken. De app modelleert geen rooster; roosterafmeting, oplegging en belasting moeten projectspecifiek worden gekozen. Zie [modelgrenzen en bronnen](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/main/docs/wapening-isokorf-rooster.md).

De Windows-installatietest tekent en exporteert deze combinatie, leest de afzonderlijke IFC-objecten terug en meet het betonvolume onafhankelijk. Upgrades vanaf 0.12.1 en oudere releases bewaren ook de lokale werkversies. In de geïnstalleerde app kies je **Updates controleren → Bijwerken**.
