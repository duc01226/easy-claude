'use strict';
// One writer domain per stable proposal, independent of corrective commits.
// Install on private durable storage supporting atomic hard links. No stale lock takeover.
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { digest, requireProof, nonempty, MAX_ROUNDS, recordGates } = require('./policy.cjs');
const MAX_GENERATIONS = 1024;
function journal(root, candidate) {
    const { authority, repository, proposal } = candidate;
    const dir = path.join(root, digest({ authority, repository, proposal }));
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = n => path.join(dir, n + '.json');
    function read() {
        const generation = fs.readdirSync(dir).reduce((max, name) => (/^\d+\.json$/.test(name) ? Math.max(max, parseInt(name, 10)) : max), 0);
        if (!generation) return { generation, records: {}, approvals: {}, repairs: [], delivered: [], events: [] };
        const state = JSON.parse(fs.readFileSync(file(generation), 'utf8'));
        requireProof(state.generation === generation);
        return state;
    }
    function append(expected, event, limit = MAX_ROUNDS) {
        const state = read();
        const key = digest(event);
        if (state.events.includes(key)) return state;
        requireProof(expected === state.generation && state.generation < MAX_GENERATIONS && nonempty(event.scope));
        if (event.type === 'assess') {
            requireProof(event.scope !== state.scope || event.epoch !== state.epoch);
            Object.assign(state, { scope: event.scope, epoch: event.epoch, records: {}, approvals: {} });
        } else {
            requireProof(event.scope === state.scope);
            if (event.type === 'repair') {
                requireProof(nonempty(event.batch) && state.repairs.length < limit && limit <= MAX_ROUNDS && !state.repairs.includes(event.batch));
                state.repairs.push(event.batch);
            } else if (event.type === 'delivered') {
                requireProof(state.repairs.includes(event.batch));
                state.delivered.push(event.batch);
            } else if (event.type === 'bind') {
                requireProof(nonempty(event.request) && !state.request);
                state.request = event.request;
            } else {
                const { body } = event.envelope;
                requireProof(recordGates.includes(body.gate) && body.scope === state.scope && body.generation === expected);
                if (event.type === 'record') {
                    const previous = state.records[body.gate];
                    requireProof(body.supersedes === (previous ? digest(previous) : null));
                    state.records[body.gate] = event.envelope;
                    delete state.approvals[body.gate];
                } else {
                    requireProof(event.type === 'approve');
                    state.approvals[body.gate] = event.envelope;
                }
            }
        }
        state.generation++;
        state.events.push(key);
        const tmp = path.join(dir, randomUUID() + '.tmp');
        fs.writeFileSync(tmp, JSON.stringify(state), { flag: 'wx', mode: 0o600, flush: true });
        try {
            fs.linkSync(tmp, file(state.generation));
        } finally {
            fs.unlinkSync(tmp);
        }
        return state;
    }
    return { read, append };
}
module.exports = { journal, MAX_GENERATIONS };
