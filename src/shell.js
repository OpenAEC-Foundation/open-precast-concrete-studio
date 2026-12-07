(() => {
  'use strict';

  const tabs = [...document.querySelectorAll('.shell-ribbon-tabs [role="tab"]')];
  const panels = new Map(tabs.map(tab => [tab.id, document.getElementById(tab.getAttribute('aria-controls'))]));

  function activateTab(tab, moveFocus = false) {
    for (const candidate of tabs) {
      const active = candidate === tab;
      candidate.setAttribute('aria-selected', String(active));
      candidate.tabIndex = active ? 0 : -1;
      const panel = panels.get(candidate.id);
      if (panel) panel.hidden = !active;
    }
    if (moveFocus) tab.focus();
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      let nextIndex;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      else return;
      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    });
  }

  document.querySelectorAll('[data-proxy]').forEach(button => {
    const command = document.getElementById(button.dataset.proxy);
    if (!command) {
      button.disabled = true;
      return;
    }
    const syncDisabled = () => { button.disabled = command.disabled; };
    syncDisabled();
    new MutationObserver(syncDisabled).observe(command, {attributes:true, attributeFilter:['disabled']});
    button.addEventListener('click', () => {
      if (!command.disabled) command.click();
    });
  });

  const ribbonViews = [...document.querySelectorAll('[data-command-view]')];
  for (const button of ribbonViews) {
    button.addEventListener('click', () => {
      const view = button.dataset.commandView;
      const original = document.querySelector('.drawing-toolbar [data-view="' + view + '"]');
      original?.click();
      for (const candidate of ribbonViews) {
        candidate.setAttribute('aria-pressed', String(candidate.dataset.commandView === view));
      }
    });
  }
  document.querySelectorAll('.drawing-toolbar [data-view]').forEach(button => {
    button.addEventListener('click', () => {
      for (const candidate of ribbonViews) {
        candidate.setAttribute('aria-pressed', String(candidate.dataset.commandView === button.dataset.view));
      }
    });
  });  window.addEventListener('precast-view', event => {
    const view = event.detail?.view;
    if (!view) return;
    for (const candidate of ribbonViews) {
      candidate.setAttribute('aria-pressed', String(candidate.dataset.commandView === view));
    }
  });
  const mark = document.getElementById('mark');
  const titleName = document.getElementById('shell-document-name');
  const tabName = document.getElementById('shell-tab-name');
  const dirtyIndicators = [document.getElementById('shell-dirty'), document.getElementById('shell-tab-dirty')];

  function updateDocumentLabel() {
    const code = mark?.value.trim() || 'Nieuw element';
    const type = document.getElementById('element-type')?.selectedOptions[0]?.textContent || 'Element';
    titleName.textContent = code;
    titleName.title = code;
    tabName.textContent = code + ' · ' + type;
    tabName.title = code + ' · ' + type;
  }

  function updateDirtyState(event) {
    const dirty = Boolean(event?.detail?.changed);
    for (const indicator of dirtyIndicators) indicator.hidden = !dirty;
  }

  mark?.addEventListener('input', updateDocumentLabel);
  document.getElementById('element-type')?.addEventListener('change', updateDocumentLabel);
  window.addEventListener('precast-status', event => {
    updateDocumentLabel();
    updateDirtyState(event);
  });
  updateDocumentLabel();
  updateDirtyState({detail:{changed:false}});
})();
