# Open Precast Concrete Studio 0.13.4 voor Windows

De BIM-overdracht vult nu voor een constructieve balkonplaat automatisch NL-SfB **23.22** in en voor een constructieve galerijplaat **23.23**. Het betonmateriaal krijgt de NAA.K.T.-naam `beton_gewapend_prefab-element`. De IFC4-export bevat ook een herkenbaar elementtype en `Pset_SlabCommon.LoadBearing`. Het BIM-paneel toont dezelfde waarden als de export.

Indicatieve wapening en roosters krijgen `metaal_staal_generiek`, en schematische isolatiekernen `isolatie_generiek_generiek`. Voor deze onderdelen moeten leverancier en constructeur de definitieve productspecificatie vastleggen.

De installatieproef tekent en exporteert een balkonplaat vanuit de Windows-app en controleert het behoud van oudere ontwerpen bij een upgrade. In de geïnstalleerde app kies je **Updates controleren → Bijwerken**.

De selectie van de actuele lokale werkversie blijft nu bewaard wanneer je tijdelijk teruggaat naar 0.13.2. Bewerkingen uit die oudere versie blijven afzonderlijk in **Werkversies** staan.
