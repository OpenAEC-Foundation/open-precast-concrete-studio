# Rust 3D viewport

De 3D-viewport gebruikt dezelfde gepinde Open BIM Suite-renderpipeline en Z-up-camera als Open Stair Studio: Rust/WASM met wgpu 27.0.1, WebGPU en WebGL2. De source is aangepast aan de prefab betonplaat. De viewport ontvangt de georiënteerde vlakken uit `src/model.js`; dezelfde vlakken voeden de IFC-export. `src/gpu-mesh.mjs` trianguleert de vlakken voor de GPU. De snijbox knipt de driehoeken in de shader en `src/section-caps.mjs` vult de open snijvlakken. De kubus kiest aanzichten van de echte Rust-camera.

De renderer is gebaseerd op Open Stair Studio `viewport/` en Open BIM Suite v2026.47.5, commit `a4747e63067524900f51dc409d4967295b438ebd`. `UPSTREAM.md` bevat de oorspronkelijke herkomst en bediening. De Rust viewportcode valt onder LGPL-3.0-or-later; zie `LICENSE`. Earcut is ISC en Clipper is BSL-1.0; zie `src/vendor/`.

Build met Rust 1.99, wasm-pack 0.15.1 en `wasm32-unknown-unknown`:

```powershell
npm run viewport:build
npm run test:browser
```

De gegenereerde `src/viewport-wasm/precast_viewport.js` en `.wasm` worden meegeleverd. Daardoor hoeven gebruikers geen Rust te installeren. De Tauri-app en een lokaal gehoste editor gebruiken de Rust-engine; bij een grafische fout blijft de SVG-weergave beschikbaar. Het uitgepakte `file://`-pakket gebruikt die SVG-weergave omdat de browser vanaf een lokaal bestand geen WASM-module kan ophalen. De snijbox beïnvloedt alleen de weergave; project, betonvolume en IFC blijven het volledige element bevatten.
