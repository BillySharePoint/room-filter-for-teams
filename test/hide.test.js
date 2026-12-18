'use strict';

// All names and IDs here are made up.
const test = require('node:test');
const assert = require('node:assert/strict');
const { EXTRAS, buildCss } = require('../src/hide.js');

const id = (c) => '19:' + c.repeat(32) + '@thread.tacv2';
const TEAM = id('a');
const R1 = TEAM;
const R2 = id('b');
const R3 = id('c');

test('nothing hidden: no CSS', () => {
  assert.equal(buildCss({ teams: [], channels: [] }, '', '', {}), '');
});

test('hides chosen channels by their ID', () => {
  const css = buildCss({ teams: [], channels: [R1, R3] }, '', '', {});
  assert.ok(css.includes('sc-channel-list-item-' + R1));
  assert.ok(css.includes('sc-channel-list-item-' + R3));
  assert.equal(css.split('\n').length, 2);
});

test('never hides the room channel or its team', () => {
  const css = buildCss({ teams: [TEAM], channels: [R1, R2, R3] }, R2, TEAM, {});
  assert.ok(!css.includes('sc-channel-list-item-' + R2));
  assert.ok(!css.includes('data-item-type="team"'));
});

test('hides a whole team', () => {
  const css = buildCss({ teams: [TEAM], channels: [] }, '', '', {});
  assert.ok(css.includes('data-item-type="team"'));
  assert.ok(css.includes('|' + TEAM));
});

test('hides the chosen extras only', () => {
  const css = buildCss({}, '', '', { communities: true, seeAllTeams: true, chats: false });
  assert.ok(css.includes(EXTRAS.communities.selector));
  assert.ok(css.includes(EXTRAS.seeAllTeams.selector));
  assert.ok(!css.includes(EXTRAS.chats.selector));
});

test('ignores unknown extras and non-true values', () => {
  assert.equal(buildCss({}, '', '', { nope: true, communities: 'yes' }), '');
});

test('escapes quotes in IDs so a rule cannot break out', () => {
  const css = buildCss({ teams: [], channels: ['a"b\\c'] }, '', '', {});
  assert.ok(css.includes('a\\"b\\\\c'));
});

test('every extra has a label and a selector', () => {
  for (const [key, item] of Object.entries(EXTRAS)) {
    assert.ok(item.label, key);
    assert.ok(item.selector, key);
  }
});

test('channel header extras keep Conversation and Shared', () => {
  const sel = EXTRAS.extraTabs.selector;
  assert.ok(sel.includes(':not([data-tid="tab-item-com.microsoft.channeltabs.conversation"])'));
  assert.ok(sel.includes(':not([aria-label="Shared"])'));
  const css = buildCss({}, '', '', { extraTabs: true, addTab: true, meetNow: true });
  assert.equal(css.split('\n').length, 3);
});
