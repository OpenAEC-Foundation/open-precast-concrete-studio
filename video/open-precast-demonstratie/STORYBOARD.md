# Van sparing tot BIM, met afwatering en kozijnkeep

| Tijd | Echt appbeeld | Tekst in beeld |
| --- | --- | --- |
| 0–5 s | 3D balkonplaat met sparing | Van plaat naar BIM |
| 5–11 s | Basisplaat wisselt naar plaat met sparing | Sparing verandert het volume |
| 11–17 s | Sparingvelden en bovenaanzicht | Beloopbaar rooster |
| 17–23 s | Doorsnede door roostersponning | De doorsnede telt mee |
| 23–29 s | 3D, snijbox, afzonderlijke inbouwdelen | Kijk binnen de plaat |
| 29–35 s | Echte galerijplaat GP-A01 in 3D | 1,5% afschot · 27 mm verval |
| 35–42 s | Bovenaanzicht met langsgoot en HWA | HWA X 720 / Y 1.680 mm |
| 42–48 s | In de app ingezoomde doorsnede | Langsgoot 120 × 20 mm |
| 48–54 s | In de app ingezoomde doorsnede | V-waterhol onderzijde 16 × 8 mm |
| 54–61 s | V-gootdoorsnede en echte appwaarschuwing | Buitenlip 1 mm lager dan HWA |
| 61–68 s | BP-VEBO-D01 doorsnede en invoervelden | Kozijnsponning en ondersprong |
| 68–74 s | Ringgoot in bovenaanzicht en 3D | Vier zijden, 13,200 L uitsparing |
| 74–81 s | BIM-paneel van BP-ROOSTER-01 | IFC4 en NL-SfB 23.22 |
| 81–84 s | Elementblad van BP-ROOSTER-01 | Eén element, één tekening |
| 84–87 s | OpenAEC-symbool | Open Precast Concrete Studio |

De schermafbeeldingen zijn rechtstreeks in de lokale app 0.13.4 vastgelegd. `capture-ui.cjs` bouwt de roosterplaat en `capture-drainage.cjs` opent het GP-A01- en BP-VEBO-D01-voorbeeld; voor de V-goot en ringgoot laadt het script valide varianten in diezelfde app. Ingezoomde details gebruiken de werkelijke SVG-doorsnede met een aangepast `viewBox`, zonder de geometrie opnieuw te tekenen.
