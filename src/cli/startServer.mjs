#!/usr/bin/env node

import { main } from 'srvx/cli';

await main({
    args: [
        '--prod',
        '--entry=dist/server/server.js',
        '--host=127.0.0.1',
        '--port=3001',
        ...process.argv.slice(2),
    ],
    usage: { command: 'tau-start' },
});
