import test from 'node:test';
import assert from 'node:assert/strict';
import { APPLICATION_KITS, PRESETS, getPresetById } from './presets';

test('PRESETS contains at least 35 structured presets across all regions and doc types', () => {
  assert.ok(PRESETS.length >= 35, `Expected >= 35 presets, found ${PRESETS.length}`);

  const regions = new Set(PRESETS.map((p) => p.region));
  assert.ok(regions.has('India'));
  assert.ok(regions.has('International / Visa'));
  assert.ok(regions.has('Academic & Standardized Tests'));

  const docTypes = new Set(PRESETS.map((p) => p.docType));
  assert.ok(docTypes.has('Passport Photo'));
  assert.ok(docTypes.has('Signature'));
  assert.ok(docTypes.has('Thumb Impression'));
  assert.ok(docTypes.has('Handwritten Declaration'));
  assert.ok(docTypes.has('PDF Document'));
});

test('All presets have valid positive dimensions, KB bounds, and unique IDs', () => {
  const ids = new Set<string>();
  for (const p of PRESETS) {
    assert.ok(!ids.has(p.id), `Duplicate preset id: ${p.id}`);
    ids.add(p.id);
    assert.ok(p.widthPx > 0 && p.heightPx > 0, `Invalid dimensions for ${p.id}`);
    assert.ok(p.minKb > 0 && p.maxKb >= p.minKb, `Invalid KB bounds for ${p.id}`);
    assert.ok([96, 200, 300, 600].includes(p.targetDpi), `Unexpected DPI for ${p.id}`);
  }
});

test('Every Application Kit references existing preset IDs', () => {
  assert.ok(APPLICATION_KITS.length >= 4);
  for (const kit of APPLICATION_KITS) {
    assert.ok(kit.presetIds.length >= 2);
    for (const pid of kit.presetIds) {
      const found = getPresetById(pid);
      assert.equal(found.id, pid, `Missing preset ${pid} in kit ${kit.id}`);
    }
  }
});
