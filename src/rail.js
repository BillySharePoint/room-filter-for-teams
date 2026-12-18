// Runs on Teams pages (isolated world).
// 1. Reads the teams and channels in the side list and saves them as the catalog.
// 2. Hides the teams, channels and extra parts of the screen chosen in the popup.
// Settings live in chrome.storage.local, so they survive closing the browser.
(() => {
  'use strict';

  const { buildCss } = globalThis.TRF_hide;
  const SCAN_DELAY = 2000;

  let hidden = { teams: [], channels: [] };
  let roomChannel = '';
  let extras = {};
  let catalog = { teams: {}, channels: {} };

  // ---------- helpers ----------

  function asHidden(h) {
    const v = h && typeof h === 'object' ? h : {};
    return {
      teams: Array.isArray(v.teams) ? v.teams.filter((x) => typeof x === 'string') : [],
      channels: Array.isArray(v.channels) ? v.channels.filter((x) => typeof x === 'string') : [],
    };
  }

  function asCatalog(c) {
    const v = c && typeof c === 'object' ? c : {};
    return {
      teams: v.teams && typeof v.teams === 'object' ? v.teams : {},
      channels: v.channels && typeof v.channels === 'object' ? v.channels : {},
    };
  }

  function asExtras(e) {
    return e && typeof e === 'object' ? e : {};
  }

  function cssString(s) {
    return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ') + '"';
  }

  function byId(root, id) {
    return root.querySelector('[id=' + cssString(id) + ']');
  }

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function teamIdOf(teamEl) {
    const value = teamEl.getAttribute('data-fui-tree-item-value') || '';
    const marker = 'OneGQL_Team|';
    const at = value.lastIndexOf(marker);
    if (at >= 0) return value.slice(at + marker.length);
    const layout = teamEl.querySelector('[data-testid^="list-item-teams-"]');
    return layout ? layout.getAttribute('data-testid').slice('list-item-teams-'.length) : '';
  }

  function channelIdOf(channelEl) {
    const testId = channelEl.getAttribute('data-testid') || '';
    const prefix = 'sc-channel-list-item-';
    return testId.startsWith(prefix) ? testId.slice(prefix.length) : '';
  }

  // After the extension is reloaded or updated, this copy is cut off from
  // storage until the Teams tab is reloaded. Stop quietly instead of throwing.
  function alive() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  // ---------- hiding ----------

  const styleEl = document.createElement('style');
  styleEl.id = 'trf-room-filter-style';

  function applyCss() {
    const room = catalog.channels[roomChannel] ? roomChannel : '';
    const roomTeam = room ? catalog.channels[room].teamId : '';
    styleEl.textContent = buildCss(hidden, room, roomTeam, extras);
    if (!styleEl.isConnected) (document.head || document.documentElement).appendChild(styleEl);
  }

  // ---------- catalog scan ----------

  let saveTimer = null;

  function saveCatalogNow() {
    clearTimeout(saveTimer);
    if (!alive()) return stop();
    chrome.storage.local.set({ catalog });
  }

  function saveCatalogSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveCatalogNow, 1000);
  }

  function scan() {
    if (!styleEl.isConnected) applyCss();
    let changed = false;

    for (const teamEl of document.querySelectorAll('[role="treeitem"][data-item-type="team"]')) {
      const id = teamIdOf(teamEl);
      if (!id) continue;
      const name = text(byId(teamEl, 'title-team-list-item-' + id));
      if (!name) continue;
      const known = catalog.teams[id];
      if (!known || known.name !== name) {
        catalog.teams[id] = { name };
        changed = true;
      }
    }

    for (const chEl of document.querySelectorAll('[role="treeitem"][data-item-type="channel"]')) {
      const id = channelIdOf(chEl);
      if (!id) continue;
      const name = text(byId(chEl, 'title-channel-list-item-' + id));
      const teamEl = chEl.parentElement && chEl.parentElement.closest('[role="treeitem"][data-item-type="team"]');
      const teamId = teamEl ? teamIdOf(teamEl) : '';
      if (!name || !teamId) continue;
      const known = catalog.channels[id];
      if (!known || known.name !== name || known.teamId !== teamId) {
        catalog.channels[id] = { name, teamId };
        changed = true;
      }
    }

    if (changed) saveCatalogSoon();
  }

  let scanQueued = false;
  function queueScan() {
    if (scanQueued) return;
    if (!alive()) return stop();
    scanQueued = true;
    setTimeout(() => {
      scanQueued = false;
      scan();
    }, SCAN_DELAY);
  }

  // ---------- Refresh from the popup ----------

  // Only the top page answers, so the popup gets one reply per tab.
  if (window === window.top) {
    chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (!msg || msg.type !== 'trf:rescan') return false;
      scan();
      saveCatalogNow();
      reply({
        teams: Object.keys(catalog.teams).length,
        channels: Object.keys(catalog.channels).length,
        teamsInPage: document.querySelectorAll('[role="treeitem"][data-item-type="team"]').length,
      });
      return false;
    });
  }

  // ---------- start ----------

  chrome.storage.local.get({ hidden: null, roomChannel: '', extras: null, catalog: null }, (res) => {
    hidden = asHidden(res.hidden);
    roomChannel = typeof res.roomChannel === 'string' ? res.roomChannel : '';
    extras = asExtras(res.extras);
    catalog = asCatalog(res.catalog);
    applyCss();
    queueScan();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.hidden) hidden = asHidden(changes.hidden.newValue);
    if (changes.roomChannel) roomChannel = typeof changes.roomChannel.newValue === 'string' ? changes.roomChannel.newValue : '';
    if (changes.extras) extras = asExtras(changes.extras.newValue);
    if (changes.catalog) {
      if (changes.catalog.newValue) {
        // Another Teams tab saved: merge, so neither tab loses entries.
        const incoming = asCatalog(changes.catalog.newValue);
        catalog = {
          teams: { ...incoming.teams, ...catalog.teams },
          channels: { ...incoming.channels, ...catalog.channels },
        };
      } else {
        catalog = { teams: {}, channels: {} }; // cleared from the popup
        queueScan();
      }
    }
    if (changes.hidden || changes.roomChannel || changes.extras || changes.catalog) applyCss();
  });

  const observer = new MutationObserver(queueScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  function stop() {
    observer.disconnect();
    clearTimeout(saveTimer);
  }
})();
