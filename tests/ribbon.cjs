const tabByCommand = new Map([
  ['new-project', 'bestand'],
  ['open-project', 'bestand'],
  ['save-project', 'bestand'],
  ['undo-edit', 'start'],
  ['redo-edit', 'start'],
  ['print-drawing', 'uitvoer'],
  ['export-ifc', 'uitvoer'],
  ['export-ifcx', 'uitvoer'],
  ['open-feedback', 'help'],
  ['check-updates', 'help']
]);

async function reveal(page, id) {
  const name = tabByCommand.get(id);
  if (!name) return;
  const tab = page.locator('#ribbon-tab-' + name);
  if (await tab.getAttribute('aria-selected') !== 'true') await tab.click();
}

function ribbonCommand(page, id) {
  const locator = page.locator('#' + id);
  if (!tabByCommand.has(id)) return locator;
  return new Proxy(locator, {
    get(target, property) {
      if (property === 'click' || property === 'focus' || property === 'isVisible') return async (...args) => {
        await reveal(page, id);
        return target[property](...args);
      };
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

module.exports = ribbonCommand;
