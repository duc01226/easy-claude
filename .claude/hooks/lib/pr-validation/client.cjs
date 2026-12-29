'use strict';
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
function settings(file = process.env.CK_PR_VALIDATION) {
    if (file === undefined) return { mode: 'off' };
    if (!path.isAbsolute(file)) throw new Error('Absolute trusted settings required');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!['observe', 'enforce', 'off'].includes(data.mode) || data.version !== 1) throw new Error('Invalid validation settings');
    return data;
}
function intercept(file) {
    try {
        const { mode } = settings(file);
        if (mode === 'off') return;
        if (mode === 'observe') return { code: 0, stderr: 'PR validation advisory: run pr-validation check before publication.\n', decision: 'observe' };
        return { code: 2, decision: 'block', stderr: 'Use the trusted pr-validation manage command for Create and Ready, including drafts.\n' };
    } catch {
        return { code: 2, decision: 'block', stderr: 'Trusted PR validation settings are unavailable.\n' };
    }
}
function send(socket, request) {
    return new Promise((resolve, reject) => {
        const client = net.createConnection(socket);
        client.setEncoding('utf8');
        let data = '';
        client.setTimeout(30000, () => client.destroy(new Error('Timeout')));
        client
            .on('error', reject)
            .on('connect', () => client.write(JSON.stringify(request) + '\n'))
            .on('data', chunk => {
                data += chunk.toString('utf8');
                if (data.length > 4194304) client.destroy(new Error('Response too large'));
                else if (data.includes('\n')) {
                    client.destroy();
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(e);
                    }
                }
            })
            .on('close', () => reject(new Error('Disconnected')));
    });
}
async function cli([operation, action, gate]) {
    const config = settings();
    if (config.mode === 'off') return { decision: 'LEGACY' };
    if (!['plan', 'run', 'check', 'record', 'request-bypass', 'manage', 'poll', 'discover', 'retarget'].includes(operation) || !path.isAbsolute(config.socket))
        throw new Error('Invalid request');
    if (config.mode === 'observe' && ['manage', 'retarget'].includes(operation)) throw new Error('Use legacy path');
    const request = { operation, action, gate };
    if (operation === 'record') request.envelope = JSON.parse(fs.readFileSync(0, 'utf8'));
    const response = await send(config.socket, request);
    if (config.mode === 'enforce' && (!['ALLOW', 'PENDING', 'BLOCK', 'RECORDED'].includes(response.decision) || response.advisory))
        throw new Error('Inactive authority');
    return response;
}
module.exports = { settings, intercept, cli };
if (require.main === module) {
    cli(process.argv.slice(2))
        .catch(() => ({ decision: 'BLOCK', reason: 'Check trusted validation settings and service' }))
        .then(result => {
            process.stdout.write(JSON.stringify(result) + '\n');
            if (!['ALLOW', 'RECORDED', 'LEGACY'].includes(result.decision)) process.exitCode = 2;
        });
}
