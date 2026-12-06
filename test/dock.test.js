import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOCK_DEFAULT,
  DOCK_FULL,
  DOCK_MAX,
  DOCK_MIN,
  clampChosenWidth,
  clampDockWidth,
  dockOffset,
  isFullDock,
} from '../src/features/settings/dock.js';

test('the dock defaults to 720 px between 380 and 1200', () => {
  assert.equal(DOCK_DEFAULT, 720);
  assert.equal(DOCK_MIN, 380);
  assert.equal(DOCK_MAX, 1200);
  assert.equal(DOCK_FULL, 900);
});

test('clampChosenWidth bounds a width without looking at the window', () => {
  assert.equal(clampChosenWidth(2000), DOCK_MAX);
  assert.equal(clampChosenWidth(10), DOCK_MIN);
  assert.equal(clampChosenWidth(null), DOCK_DEFAULT);
  assert.equal(clampChosenWidth('nonsense'), DOCK_DEFAULT);
  assert.equal(clampChosenWidth(733.6), 734);
});

test('the rendered width never takes more than 65% of the window', () => {
  assert.equal(clampDockWidth(720, 1000), 650);
  assert.equal(clampDockWidth(720, 1420), 720);
  assert.equal(clampDockWidth(1200, 1300), 845);
  assert.equal(clampDockWidth(720, 400), DOCK_MIN);
});

test('a non-numeric viewport is treated as a desktop window', () => {
  assert.equal(clampDockWidth(900, 0), 900);
  assert.equal(clampDockWidth(900, undefined), 900);
});

test('a window narrower than 900 px gets a full rail', () => {
  assert.equal(isFullDock(899), true);
  assert.equal(isFullDock(900), false);
  assert.equal(isFullDock(1920), false);
  assert.equal(isFullDock(0), false);
});

test('the page shift equals the rendered width and is zero on a full rail', () => {
  assert.equal(dockOffset(720, 1600), 720);
  assert.equal(dockOffset(720, 1000), 650);
  assert.equal(dockOffset(720, 899), 0);
});
