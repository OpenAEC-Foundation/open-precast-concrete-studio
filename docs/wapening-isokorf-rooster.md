# Wapening, thermische verbinding en roostersponning

## Modelgrens

De plaat is één gesloten betonlichaam (`IfcSlab`). De optionele staven zijn afzonderlijke `IfcReinforcingBar`-objecten; de thermische modules zijn afzonderlijke `IfcDiscreteAccessory`-objecten. Hun volumes tellen niet mee bij `Qto_SlabBaseQuantities.NetVolume` of de indicatieve betonmassa. De roostersponning is een echte uitsparing in de bovenzijde van de plaat en verlaagt dat betonvolume wel.

De wapening is een **indicatief raster** van rechte boven- en onderstaven in twee richtingen. De invoer bevat diameter, hartafstand en nominale dekking. Staven worden bij sparingen en plaatselijke profielen onderbroken. Er is geen berekening van belasting, verankering, overlappingslengte, buigvorm of extra randwapening. In de 3D-weergave toont **Toon inbouwdelen** de staven en thermische modules los van het beton. De snijbox werkt in beide weergaven.

Het thermische model toont de isolatiekern van één tot twaalf aaneengesloten modules aan de gevel. De geselecteerde familie T/XT bepaalt een schematische isolatiedikte van 80/120 mm; K-E is bedoeld voor een uitkragende en Q-E voor een ondersteunde plaat. Dit is geen exacte fabrikantgeometrie of productselectie. De app weigert modules buiten de plaat, ter plaatse van een gevelsparing en bij een geveldoorsnede met opstand of sponning. Sterkteklasse, bijlegwapening, brandwerendheid, IDock en aansluitende vloer horen in de projectspecifieke uitwerking.

Een **roostersponning** bestaat uit vier aaneengesloten, vlakke oplegstroken rond een geheel binnen de plaat gelegen rechthoekige sparing. Oplegbreedte en verdieping zijn instelbaar. Je kunt nu ook een stalen spijlenrooster inleggen. Hoogte, spijlafstand en spijldikte zijn instelbaar. Het rooster volgt het afschot, ligt vlak met het loopvlak en krijgt rondom 3 mm inlegspeling. De app eist minimaal 30 mm resterende oplegging. Het rooster is een apart `IfcDiscreteAccessory` en telt niet mee in het betonvolume. De roostersponning blijft een echte betonuitsparing.

De geometrie is **schematisch**. De leverancier moet draagkracht en doorbuiging voor de vrije overspanning, bevestiging, slipweerstand, afwatering, maaswijdte en projectspecifieke veiligheidsregels beoordelen. De voorgestelde 40 × 20 mm sponning en 33 mm spijlafstand zijn ontwerpwaarden, geen universele leveranciersmaat of bewijs van beloopbaarheid.

## Geraadpleegde bronnen

- [Schöck Nederland, modulair bouwen](https://www.schoeck.com/nl/modulair-bouwen-1): T/XT en K-E/Q-E, thermische onderbreking 80/120 mm en achterafmontage.
- [Schöck Nederland, T K-E](https://www.schoeck.com/nl/t-k-e): halve en kwart modules en combinatie met IDock.
- [Schöck, technische informatie beton-beton 2025](https://www.schoeck.com/viewfile/8586/Technische_Informatie_Schoeck_Isokorb_T_voor_beton_beton_aansluitingen__8586__.pdf): typering, maatvoering en bijlegwapening; het geselecteerde product moet projectspecifiek worden getoetst.
- [Vebo, prefab balkons](https://www.vebo.nl/balkons): ingebouwde Isokorf-elementen en uitvoeringscontext voor prefab balkons.
- [buildingSMART IFC4, IfcReinforcingBar](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2/HTML/schema/ifcstructuralelementsdomain/lexical/ifcreinforcingbar.htm) en [IfcDiscreteAccessory](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2/HTML/schema/ifcsharedcomponentelements/lexical/ifcdiscreteaccessory.htm): objectklassen en eigenschappen voor de IFC4-export.
- [Lichtgitter, handboek roosters](https://www.lichtgitter.com/images/downloads/Seite-Downloads/lichtgitter-handbuch-200624.pdf): de producent noemt minimaal 30 mm opleglengte voor metalen roosters en behandelt de belastbaarheid afzonderlijk.
- [MEISER, persroosters](https://www.meiser.de/de/produkt/pressroste.html): draag- en vulstaven, gangbare maasindelingen en productspecifieke uitvoering.
