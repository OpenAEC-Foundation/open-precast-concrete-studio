# Review demofilm

De film volgt een balkonplaat van sparing en rooster tot BIM-gegevens. Daarna toont hij een echte galerijplaat met afschot, goot, HWA en waterhol, een V-goot met een appwaarschuwing, een balkon met kozijnkeep en een ringgoot. De schermbeelden zijn uit de lokale app (versie 0.13.4) opgenomen.

## Controle

- HyperFrames `check`: geslaagd, zonder fouten in timing, audio, lay-out, contrast of motion; 87 seconden op 1920 × 1080.
- Beelden van elk nieuw detailshot, overgangen en eindkaart visueel nagekeken.
- De snijbox-opname toont een werkelijke doorsnede door het model.
- De opgegeven 0,899 m³ is de afgeronde waarde van het projectvolume 0,898752 m³.
- De afwateringswaarden komen uit de app: GP-A01 1,077 m³, uitsparing 8,870 L, HWA X 720 / Y 1.680 mm. De V-gootvariant geeft de waarschuwing voor een buitenlip die 1 mm lager ligt dan de HWA. De ringgootvariant rekent 13,200 L uitsparing.
- Tien lintwaarschuwingen voor een dichte tijdlijn blijven staan: de betrokken shots tonen bewust opeenvolgende toestanden of simultane onderdelen van hetzelfde element.
- Het definitieve MP4-bestand is met FFprobe gecontroleerd: H.264, 1920 × 1080, 30 fps, 87,000 s en AAC-audio. FFmpeg heeft het gehele bestand zonder decoderfout gelezen; beelden op 57 en 64 s zijn opnieuw uit het MP4 gecontroleerd. De SHA-256 van het releasebestand komt overeen met de lokale render.

Het elementblad is het minst leesbare shot op een klein scherm. Het verschijnt daarom als bewijs van de export, terwijl de belangrijkste specificaties eerder groot in beeld staan.
