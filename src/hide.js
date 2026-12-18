// Builds the CSS that hides chosen parts of Microsoft Teams on the web.
// Pure, so it can be tested. Loaded before rail.js, and by the Node tests.
(function (root) {
  'use strict';

  // Parts of the Teams screen a room computer doesn't need.
  // Checked against the Teams web page on 17 Dec 2026.
  const EXTRAS = {
    seeAllTeams: {
      label: '"See all your teams" link',
      selector: '[role="treeitem"][aria-level="2"]:has(> [data-testid="see-all-your-teams-button"])',
    },
    communities: {
      label: 'Communities',
      selector: '[role="treeitem"][data-item-type="engage-communities"]',
    },
    quickViews: {
      label: 'Quick views (Discover, Drafts)',
      selector: '[role="treeitem"][data-item-type="quick-views"]',
    },
    copilot: {
      label: 'Copilot',
      selector: '[role="treeitem"][data-testid="list-item-metaos-copilot"]',
    },
    favorites: {
      label: 'Favorites',
      selector: '[role="treeitem"][data-item-type="custom-folder"]',
    },
    chats: {
      label: 'Chats (and New message)',
      selector: '[role="treeitem"][data-item-type="chats"]',
    },
    filters: {
      label: 'Filter buttons (Unread, Channels, Chats)',
      selector: '[data-testid="simple-collab-left-rail-sticky-filter-v2"]',
    },
    appBar: {
      label: 'Left app bar (Activity, Calendar, …)',
      selector: '[role="navigation"][aria-label="Apps"]',
    },
    // Channel header
    extraTabs: {
      label: 'Extra channel tabs (Page, Notes, …)',
      selector:
        '[role="tab"][data-tid^="tab-item-"]:not([data-tid="tab-item-com.microsoft.channeltabs.conversation"]):not([aria-label="Shared"])',
    },
    addTab: {
      label: 'Add a tab (+)',
      selector: '[data-tid="add-tab-button"]',
    },
    meetNow: {
      label: 'Meet now',
      selector: '[data-tid="entity-header-toolbar"] > :has([data-tid="channel-meet-header-main-btn"])',
    },
  };

  function cssString(s) {
    return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ') + '"';
  }

  // hidden: { teams: [id], channels: [id] }; roomChannel: never hidden;
  // roomTeam: the room channel's team, never hidden; extras: { key: true }
  function buildCss(hidden, roomChannel, roomTeam, extras) {
    const h = hidden || {};
    const rules = [];
    for (const id of h.teams || []) {
      if (id === roomTeam) continue;
      rules.push('[role="treeitem"][data-item-type="team"][data-fui-tree-item-value$=' + cssString('|' + id) + ']');
    }
    for (const id of h.channels || []) {
      if (id === roomChannel) continue;
      rules.push('[role="treeitem"][data-item-type="channel"][data-testid=' + cssString('sc-channel-list-item-' + id) + ']');
    }
    for (const [key, on] of Object.entries(extras || {})) {
      if (on === true && EXTRAS[key]) rules.push(EXTRAS[key].selector);
    }
    // One CSS rule per item, so one selector the browser rejects can't undo the others.
    return rules.map((sel) => sel + ' { display: none !important; }').join('\n');
  }

  const api = { EXTRAS, buildCss };
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.TRF_hide = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
