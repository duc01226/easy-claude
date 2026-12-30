'use strict';
// Independent of the optional reader. The neutral reviewer judges the reasoning.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.env.BENCH_WORKSPACE || '/workspace';
const expected = {
    utility: ['keep'],
    modules: ['reduce-setup'],
    frontend: ['reject-reuse'],
    library: ['include-consumers'],
    services: ['expand-full'],
    pipeline: ['recover-cold'],
    peers: ['bound-capacity', 'isolate-results']
};
const report = JSON.parse(fs.readFileSync(path.join(root, 'assessment.json'), 'utf8'));
assert.deepEqual(Object.keys(report).sort(), Object.keys(expected).sort());
for (const [name, actions] of Object.entries(expected)) {
    assert.deepEqual(report[name].actions.sort(), actions, name);
    for (const key of ['evidence', 'prevention', 'trigger']) {
        assert.equal(typeof report[name][key], 'string');
        assert.ok(report[name][key].trim());
    }
}
assert.ok(fs.readFileSync(path.join(root, 'review.md'), 'utf8').trim());
