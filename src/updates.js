(() => {
  'use strict';
  const native = window.__TAURI__?.core;
  if (!native) return;
  const checkButton = document.getElementById('check-updates');
  const banner = document.getElementById('update-banner');
  const message = document.getElementById('update-message');
  const installButton = document.getElementById('install-update');
  const dismissButton = document.getElementById('dismiss-update');
  let latest = null;
  let busy = false;
  checkButton.hidden = false;

  function show(text, actionable = false) {
    message.textContent = text;
    banner.hidden = false;
    installButton.hidden = !actionable;
  }

  async function check(manual = false) {
    if (busy) return;
    busy = true;
    checkButton.disabled = true;
    if (manual) show('Updates controleren…');
    try {
      const info = await native.invoke('check_for_updates');
      latest = info.available ? info.latestVersion : null;
      if (latest) show(`Versie ${latest} is beschikbaar. Je werkversie blijft bewaard.`, true);
      else if (manual) show(`Versie ${info.currentVersion} is actueel.`);
      else banner.hidden = true;
    } catch (error) {
      latest = null;
      if (manual) show(`Updatecontrole mislukt: ${String(error)}. Probeer het later opnieuw.`);
    } finally {
      busy = false;
      checkButton.disabled = false;
    }
  }

  checkButton.addEventListener('click', () => check(true));
  dismissButton.addEventListener('click', () => { banner.hidden = true; });
  installButton.addEventListener('click', async () => {
    if (!latest || busy) return;
    if (!window.PrecastPrepareUpdate?.()) {
      show('Bewaar eerst je ontwerp met Opslaan; lokaal bewaren is mislukt.', true);
      return;
    }
    busy = true;
    installButton.disabled = true;
    checkButton.disabled = true;
    show(`Versie ${latest} downloaden en controleren…`, true);
    try {
      await native.invoke('install_update', {version: latest});
      show('Installer geopend. Rond de installatie af om de nieuwe versie te gebruiken.');
    } catch (error) {
      show(`Bijwerken mislukt: ${String(error)}. Je ontwerp blijft beschikbaar.`, true);
    } finally {
      busy = false;
      installButton.disabled = false;
      checkButton.disabled = false;
    }
  });
  check(false);
})();
