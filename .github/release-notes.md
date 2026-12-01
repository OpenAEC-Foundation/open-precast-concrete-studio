# Open Precast Concrete Studio 0.13.1 voor Windows

Bij een rechthoekige sparing met roostersponning kun je nu **Rooster tekenen** inschakelen. De app tekent een stalen spijlenrooster in plan, doorsnede en de Rust 3D-weergave. Hoogte, spijlafstand en spijldikte zijn instelbaar. Het rooster volgt het afschot, krijgt 3 mm inlegspeling en vereist minimaal 30 mm resterende oplegging.

Het rooster is een afzonderlijk `IfcDiscreteAccessory` met maat- en opleggeigenschappen. Het betonvolume blijft ongewijzigd wanneer je een rooster toevoegt; alleen de betonuitsparing van de sponning wordt afgetrokken. Wapening en Isokorf-elementen uit 0.13.0 blijven beschikbaar.

Het rooster is een coördinatiemodel. Laat leverancier en constructeur de draagkracht, doorbuiging, maaswijdte, slipweerstand en bevestiging voor het project beoordelen. Zie [modelgrenzen en bronnen](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/blob/main/docs/wapening-isokorf-rooster.md).

De Windows-installatietest tekent en exporteert de plaat met rooster, wapening en Isokorf, leest de IFC-objecten terug en meet het beton- en roostervolume onafhankelijk. De upgradeproeven omvatten 0.13.0 en eerdere releases. In de geïnstalleerde app kies je **Updates controleren → Bijwerken**.
