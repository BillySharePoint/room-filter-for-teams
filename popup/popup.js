'use strict';

const { EXTRAS } = globalThis.TRF_hide;

const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty');
const summaryEl = document.getElementById('summary');
const extrasEl = document.getElementById('extras');
const statusEl = document.getElementById('refresh-status');
const reloadBtn = document.getElementById('reload-tab');

let state = {
  hidden: { teams: [], channels: [] },
  roomChannel: '',
  extras: {},
  catalog: { teams: {}, channels: {} },
};
let teamsTabId = null;

// ---------- helpers ----------

function asHidden(h) {
  const v = h && typeof h === 'object' ? h : {};
  return {
    teams: Array.isArray(v.teams) ? v.teams : [],
    channels: Array.isArray(v.channels) ? v.channels : [],
  };
}

function asCatalog(c) {
  const v = c && typeof c === 'object' ? c : {};
  return {
    teams: v.teams && typeof v.teams === 'object' ? v.teams : {},
    channels: v.channels && typeof v.channels === 'object' ? v.channels : {},
  };
}

function byName(a, b) {
  return a[1].name.localeCompare(b[1].name, undefined, { numeric: true });
}

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'text') node.textContent = v;
    else if (k === 'className') node.className = v;
    else node.setAttribute(k, v);
  }
  for (const child of children || []) node.appendChild(child);
  return node;
}

function save(changes) {
  Object.assign(state, changes);
  chrome.storage.local.set(changes);
  render();
}

function toggle(list, id, on) {
  const set = new Set(list);
  if (on) set.add(id);
  else set.delete(id);
  return [...set];
}

function roomTeam() {
  const room = state.catalog.channels[state.roomChannel];
  return room ? room.teamId : '';
}

function switchEl(label, key, shown, disabled, onChange) {
  const box = el('input', { type: 'checkbox', role: 'switch', className: 'switch', 'aria-label': label, 'data-key': key });
  box.checked = shown;
  box.disabled = disabled;
  box.addEventListener('change', () => onChange(box.checked));
  return box;
}

// ---------- actions ----------

// Make this channel the room's channel and hide every other channel in its team.
function makeRoom(channelId) {
  const channel = state.catalog.channels[channelId];
  if (!channel) return;
  const channels = new Set(state.hidden.channels);
  for (const [id, ch] of Object.entries(state.catalog.channels)) {
    if (ch.teamId === channel.teamId && id !== channelId) channels.add(id);
  }
  channels.delete(channelId);
  save({
    roomChannel: channelId,
    hidden: { teams: state.hidden.teams.filter((id) => id !== channel.teamId), channels: [...channels] },
  });
}

function setChannels(teamId, show) {
  const channels = new Set(state.hidden.channels);
  for (const [id, ch] of Object.entries(state.catalog.channels)) {
    if (ch.teamId !== teamId || id === state.roomChannel) continue;
    if (show) channels.delete(id);
    else channels.add(id);
  }
  save({ hidden: { teams: state.hidden.teams, channels: [...channels] } });
}

function setAllExtras(hide) {
  const extras = {};
  for (const key of Object.keys(EXTRAS)) extras[key] = hide;
  save({ extras });
}

// ---------- rendering ----------

function renderSummary() {
  const room = state.catalog.channels[state.roomChannel];
  const all = Object.entries(state.catalog.channels);
  const shown = all.filter(
    ([id, ch]) => id === state.roomChannel || (!state.hidden.teams.includes(ch.teamId) && !state.hidden.channels.includes(id))
  ).length;
  summaryEl.textContent =
    (room ? 'This computer: ' + room.name : 'No room set') + ' · showing ' + shown + ' of ' + all.length + ' channels';
}

function renderExtras() {
  extrasEl.textContent = '';
  for (const [key, item] of Object.entries(EXTRAS)) {
    const shown = state.extras[key] !== true;
    extrasEl.appendChild(
      el('div', { className: 'channel' + (shown ? '' : ' is-off') }, [
        switchEl((shown ? 'Hide ' : 'Show ') + item.label, 'extra:' + key, shown, false, (on) =>
          save({ extras: { ...state.extras, [key]: !on } })
        ),
        el('span', { className: 'name', text: item.label }),
      ])
    );
  }
}

function render() {
  const focusedKey = document.activeElement && document.activeElement.dataset.key;
  listEl.textContent = '';
  const teams = Object.entries(state.catalog.teams).sort(byName);
  emptyEl.hidden = teams.length > 0;
  const lockedTeam = roomTeam();

  for (const [teamId, team] of teams) {
    const isRoomTeam = teamId === lockedTeam;
    const teamHidden = state.hidden.teams.includes(teamId) && !isRoomTeam;

    const showAll = el('button', { type: 'button', className: 'link', text: 'Show all', 'data-key': 'all:' + teamId });
    const hideAll = el('button', { type: 'button', className: 'link', text: 'Hide all', 'data-key': 'none:' + teamId });
    showAll.disabled = hideAll.disabled = teamHidden;
    showAll.addEventListener('click', () => setChannels(teamId, true));
    hideAll.addEventListener('click', () => setChannels(teamId, false));

    const card = el('div', { className: 'team' + (teamHidden ? ' is-off' : '') }, [
      el('div', { className: 'team-head' }, [
        switchEl(
          (teamHidden ? 'Show' : 'Hide') + ' team ' + team.name,
          'team:' + teamId,
          !teamHidden,
          isRoomTeam,
          (shown) => save({ hidden: { teams: toggle(state.hidden.teams, teamId, !shown), channels: state.hidden.channels } })
        ),
        el('span', { className: 'name', text: team.name }),
        el('span', { className: 'links' }, [showAll, hideAll]),
      ]),
    ]);

    const channels = Object.entries(state.catalog.channels)
      .filter(([, ch]) => ch.teamId === teamId)
      .sort(byName);

    for (const [channelId, ch] of channels) {
      const isRoom = channelId === state.roomChannel;
      const shown = isRoom || (!teamHidden && !state.hidden.channels.includes(channelId));

      let roomEl;
      if (isRoom) {
        roomEl = el('span', { className: 'room-badge', text: 'This room' });
      } else {
        roomEl = el('button', {
          type: 'button',
          className: 'set-room',
          text: 'Set as room',
          title: "Make this the computer's room channel: always shown, other channels in this team hidden",
          'data-key': 'room:' + channelId,
        });
        roomEl.disabled = teamHidden;
        roomEl.addEventListener('click', () => makeRoom(channelId));
      }

      card.appendChild(
        el('div', { className: 'channel' + (shown ? '' : ' is-off') + (isRoom ? ' is-room' : '') }, [
          switchEl(
            (shown ? 'Hide' : 'Show') + ' channel ' + ch.name,
            'ch:' + channelId,
            shown,
            teamHidden || isRoom,
            (on) => save({ hidden: { teams: state.hidden.teams, channels: toggle(state.hidden.channels, channelId, !on) } })
          ),
          el('span', { className: 'name', text: ch.name }),
          roomEl,
        ])
      );
    }

    listEl.appendChild(card);
  }

  renderSummary();
  renderExtras();

  if (focusedKey) {
    const again = document.querySelector('[data-key="' + CSS.escape(focusedKey) + '"]');
    if (again) again.focus();
  }
}

// ---------- Refresh list ----------

function showStatus(message, warn) {
  statusEl.textContent = message;
  statusEl.classList.toggle('warn', Boolean(warn));
  statusEl.hidden = !message;
}

function isTeamsUrl(url) {
  return /^https:\/\/(teams\.microsoft\.com|teams\.cloud\.microsoft)\//.test(url || '');
}

// Ask the Teams tab to read its list now. If it doesn't answer, its copy of
// the extension is out of date (the extension was reloaded): offer a reload.
function refresh() {
  reloadBtn.hidden = true;
  showStatus('Reading the list from Teams…');
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    // tab.url is only visible for Teams tabs; if it's missing, try anyway.
    if (!tab || (tab.url && !isTeamsUrl(tab.url))) {
      teamsTabId = null;
      showStatus('Open this window from the Teams tab, then click Refresh list.', true);
      return;
    }
    teamsTabId = tab.id;
    chrome.tabs.sendMessage(tab.id, { type: 'trf:rescan' }, (res) => {
      if (chrome.runtime.lastError || !res) {
        showStatus('The Teams tab needs to be reloaded before the list can be read.', true);
        reloadBtn.hidden = false;
        return;
      }
      if (!res.teamsInPage) {
        showStatus('No teams visible in Teams. Go to Chat and expand "Teams and channels", then refresh.', true);
        return;
      }
      showStatus('Found ' + res.teams + ' teams and ' + res.channels + ' channels.');
    });
  });
}

document.getElementById('refresh').addEventListener('click', refresh);

reloadBtn.addEventListener('click', () => {
  if (teamsTabId == null) return;
  chrome.tabs.reload(teamsTabId, {}, () => {
    reloadBtn.hidden = true;
    showStatus('Reloading Teams… click Refresh list once Teams has loaded.');
  });
});

document.getElementById('show-all').addEventListener('click', () =>
  save({ hidden: { teams: [], channels: [] }, roomChannel: '', extras: {} })
);

document.getElementById('extras-show').addEventListener('click', () => setAllExtras(false));
document.getElementById('extras-hide').addEventListener('click', () => setAllExtras(true));

document.getElementById('forget').addEventListener('click', () => {
  chrome.storage.local.remove('catalog');
  state.catalog = { teams: {}, channels: {} };
  render();
  showStatus('Saved list cleared. Click Refresh list to read it again.');
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.catalog) {
    state.catalog = asCatalog(changes.catalog.newValue);
    render();
  }
});

// ---------- start ----------

// Settings from the removed notification features (versions up to 0.7.2).
chrome.storage.local.remove(['roomOnly', 'diagnostics', 'diagnosticsUntil']);

chrome.storage.local.get({ hidden: null, roomChannel: '', extras: null, catalog: null }, (res) => {
  state.hidden = asHidden(res.hidden);
  state.roomChannel = typeof res.roomChannel === 'string' ? res.roomChannel : '';
  state.extras = res.extras && typeof res.extras === 'object' ? res.extras : {};
  state.catalog = asCatalog(res.catalog);
  render();
  refresh(); // read the latest list each time the window opens
});
