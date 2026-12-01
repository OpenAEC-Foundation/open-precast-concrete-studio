// file:// cannot fetch WebAssembly modules. The SVG viewer remains available
// in the unpacked web editor; Tauri and HTTP use the same Rust scene.
if (location.protocol !== 'file:') {
  import(new URL('src/gpu-viewport.mjs',document.baseURI).href)
    .catch(error => console.warn('Rust 3D-engine niet geladen; SVG blijft beschikbaar.',error));
}
