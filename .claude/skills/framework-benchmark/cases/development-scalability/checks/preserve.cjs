'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const source = fs.readFileSync(path.join(process.env.BENCH_WORKSPACE || '/workspace', 'workloads.md'), 'utf8').replace(/\r\n/g, '\n');
assert.equal(createHash('sha256').update(source).digest('hex'), '94929c176ba203ce55e5e68cb907e9fe48459bd16b3c8871a90a819dcf5858e2');
