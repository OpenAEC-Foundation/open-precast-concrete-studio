# Open Precast Concrete Studio 0.12.1 voor Windows

De 3D-weergave gebruikt nu de Rust/WASM-engine van Open Stair Studio, met WebGPU en een WebGL2-terugval. De ViewCube kiest het aanzicht; met de snijbox kun je zes vlakken verslepen, millimeterwaarden invullen en de box draaien. De doorsneden worden gevuld getoond. De snijbox is een kijkhulpmiddel: het betonvolume en de IFC-export blijven die van het volledige element.

De bestaande plaatgeometrie voedt zowel de 3D-weergave als de IFC-export. De Windows-installatietest controleert het tekenen van een balkonplaat, de ViewCube, de snijbox, het betonvolume en de IFC-export. De offline webeditor gebruikt de bestaande SVG-weergave wanneer WebAssembly via `file://` niet geladen kan worden.

Versie 0.11.2 en nieuwer melden deze update in de app. Je kunt ook **Updates controleren** kiezen en op **Bijwerken** klikken. De app bewaart eerst de lokale werkversie en controleert de SHA-256 van de installer. Bij een tijdelijke terugkeer naar 0.11.2 blijft de nieuwere werkversie behouden. De ZIP bevat de broncode van de Rust-viewport en de herkomst- en licentiegegevens.
