import { spawn } from 'child_process';
import { describe, expect, inject, it } from 'vitest';

const start = (script, env) => {
  const child = spawn(process.execPath, [script], {
    cwd: new URL('..', import.meta.url).pathname,
    env: { ...process.env, MONGO_URI: `${inject('mongoUri')}hoplynk-process`, PORT: '0', HOST: '', NODE_ENV: 'test', ...env },
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  const waitFor = (pattern, count = 1) =>
    new Promise((resolve, reject) => {
      const check = () => {
        const matches = [...output.matchAll(new RegExp(pattern, 'g'))];
        if (matches.length >= count) resolve(matches);
      };
      child.stdout.on('data', check);
      child.stderr.on('data', check);
      child.on('exit', () => reject(new Error(`exited early:\n${output}`)));
      check();
    });
  const exit = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  return { child, waitFor, exit };
};

describe('server.js', () => {
  it('listens on 127.0.0.1 by default and exits cleanly on SIGTERM', async () => {
    const server = start('server.js');
    const [match] = await server.waitFor('Server running on ([\\d.]+):(\\d+)');
    expect(match[1]).toBe('127.0.0.1');

    const res = await fetch(`http://127.0.0.1:${match[2]}/health`);
    expect(res.status).toBe(200);

    server.child.kill('SIGTERM');
    expect(await server.exit).toBe(0);
  });
});

describe('cluster.js', () => {
  it('starts WEB_CONCURRENCY workers on one port and stops them on SIGTERM', async () => {
    const cluster = start('cluster.js', { WEB_CONCURRENCY: '2' });
    const matches = await cluster.waitFor('Server running on ([\\d.]+):(\\d+)', 2);
    expect(new Set(matches.map((m) => m[2])).size).toBe(1);

    cluster.child.kill('SIGTERM');
    expect(await cluster.exit).toBe(0);
  });
});
