'use strict';

const { nonempty } = require('./policy.cjs');

// The impact reviewer names the obligations. The context reviewer must account for
// those exact tasks and the full candidate path set, including both sides of a move.
const routes = ['reuse', 'references', 'discovery', 'lessons', 'root'];
const actions = ['scan', 'learn', 'ai-context-refresh', 'verify', 'owner'];
const kinds = ['shared', 'example', 'replacement', 'retired', 'candidate', 'lesson', 'root'];

function sameSet(actual, expected) {
    if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== expected.length) return false;
    const remaining = new Set(expected);
    return remaining.size === expected.length && actual.every(value => nonempty(value) && remaining.delete(value));
}

function validDecision(task, decision) {
    const { kind, previous, expected } = task;
    const { action, outcome, owner, caller, limits, reason, lookup } = decision;
    if (!kinds.includes(kind) || !actions.includes(action) || !nonempty(reason) || !nonempty(owner)) return false;
    if (!['verified', 'updated', 'declined'].includes(outcome)) return false;
    if (outcome === 'declined' && !['candidate', 'lesson'].includes(kind)) return false;
    if (outcome === 'updated' && action === 'verify') return false;
    if (action === 'owner' && (outcome !== 'updated' || !nonempty(decision.approval) || (kind === 'lesson' && !nonempty(previous)))) return false;
    if (action === 'learn' && (kind !== 'lesson' || (outcome === 'updated' && !nonempty(decision.approval)))) return false;
    if (action === 'ai-context-refresh' && kind !== 'root') return false;
    if (kind === 'lesson' && outcome === 'updated' && !['learn', 'owner'].includes(action)) return false;
    if (kind === 'root' && outcome === 'updated' && !['ai-context-refresh', 'owner'].includes(action)) return false;
    if (action === 'scan' && ['lesson', 'root'].includes(kind)) return false;
    if (!nonempty(lookup?.query) || !nonempty(lookup.source) || !nonempty(lookup.observation)) return false;
    if (['replacement', 'retired'].includes(kind) && !nonempty(previous)) return false;
    if (previous !== undefined && (!nonempty(previous) || previous === lookup.selected)) return false;
    if (kind === 'retired' || outcome === 'declined') return expected === null && lookup.selected === null;
    if (!nonempty(expected) || lookup.selected !== expected) return false;
    if (['lesson', 'root'].includes(kind)) return true;
    return nonempty(caller) && nonempty(limits) && nonempty(decision.example);
}

function contextVerified(paths, scope, impact, result) {
    const proof = result?.guidance;
    const tasks = impact?.contextTasks;
    if (!proof || proof.scope !== scope || !nonempty(proof.reason) || !sameSet(proof.checked, routes)) return false;
    if (proof.unresolved !== undefined && (!Array.isArray(proof.unresolved) || proof.unresolved.length)) return false;
    if (!paths?.length || !sameSet(proof.paths, paths) || !Array.isArray(tasks) || !Array.isArray(proof.decisions)) return false;
    if (
        !sameSet(
            proof.decisions.map(d => d?.id),
            tasks.map(t => t?.id)
        )
    )
        return false;
    const byId = new Map(tasks.map(task => [task.id, task]));
    if (!proof.decisions.every(d => validDecision(byId.get(d.id), d))) return false;
    if (proof.decisions.some(d => d.outcome === 'updated')) return result.change === 'updated';
    return result.change === 'verified' || (!tasks.length && result.change === 'unaffected');
}

module.exports = { contextVerified };
