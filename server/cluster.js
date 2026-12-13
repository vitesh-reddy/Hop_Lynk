import cluster from 'cluster';
import os from 'os';

// Runs one API worker per CPU core, or WEB_CONCURRENCY workers. The API keeps
// no session state in memory, so any worker can serve any request. Each worker
// has its own link cache, click buffer and rate-limit counters.
const workers = Number(process.env.WEB_CONCURRENCY) || os.availableParallelism?.() || os.cpus().length;

if (cluster.isPrimary) {
  let stopping = false;
  console.log(`Starting ${workers} API workers`);
  for (let i = 0; i < workers; i += 1) cluster.fork();

  cluster.on('exit', (worker, code) => {
    if (stopping) return;
    console.error(`Worker ${worker.process.pid} exited with code ${code}, starting a new one`);
    cluster.fork();
  });

  const stop = () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers)) worker.process.kill('SIGTERM');
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
} else {
  await import('./server.js');
}
