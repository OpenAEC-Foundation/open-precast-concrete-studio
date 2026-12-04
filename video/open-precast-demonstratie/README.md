# Open Precast Concrete Studio detailfilm

De 87 seconden durende film laat werkelijke appbeelden zien: sparing met rooster, snijbox, galerijplaat met langsgoot en HWA, waterhol, waarschuwing voor een te lage buitenlip, kozijnsponning en ringgoot. De laatste shots tonen BIM-gegevens en een elementblad.

De opnamen worden gemaakt met Playwright uit de lokale app:

```powershell
node video/open-precast-demonstratie/capture-ui.cjs
node video/open-precast-demonstratie/capture-drainage.cjs
```

De getoonde GP-A01 en BP-VEBO-D01 zijn bestaande voorbeeldbestanden in `examples/`. De V-goot en ringgoot zijn gevalideerde varianten die door `capture-drainage.cjs` in dezelfde app worden geopend. De vergrotingen van goot, waterhol en kozijnkeep zijn uitsneden van de echte SVG-doorsnede van de app.

De videomontage staat in `build-scenes.mjs` en de bewerkbare HyperFrames-composities in `compositions/`. Met `node build-scenes.mjs` genereer je de scènes opnieuw. Zie `SPEC.md`, `STORYBOARD.md` en `REVIEW.md` voor beeldkeuzes en controlepunten. Het MP4-bestand staat als asset bij de [v0.13.4-release](https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/tag/v0.13.4).
