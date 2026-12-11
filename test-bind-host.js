const assert = require('node:assert/strict');
const net = require('node:net');
const { spawn } = require('node:child_process');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startServer(extraEnv) {
  const port = await getFreePort();
  const output = [];
  const env = {
    ...process.env,
    DATABASE_URL: 'postgresql://localhost/markdown_mash_bind_host_test',
    GUEST_TRIAL_JWT_SECRET: 'b'.repeat(64),
    JWT_SECRET: 'a'.repeat(64),
    NODE_ENV: 'development',
    PORT: String(port),
    SKIP_DATABASE_INIT: 'true',
    ...extraEnv
  };
  if (!('BIND_HOST' in extraEnv)) delete env.BIND_HOST;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', chunk => output.push(chunk.toString()));
  child.stderr.on('data', chunk => output.push(chunk.toString()));

  const url = `http://127.0.0.1:${port}/api/admin/auth/config`;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) {
      throw new Error(`Bind host test server exited early:\n${output.join('')}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return { child, output, port, response };
    } catch (error) {
      // Server is still starting.
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  child.kill('SIGTERM');
  throw new Error(`Bind host test server did not start:\n${output.join('')}`);
}

async function run() {
  const bound = await startServer({ BIND_HOST: '127.0.0.1' });
  try {
    assert.equal(bound.response.status, 200);
    assert.match(
      bound.output.join(''),
      new RegExp(`running on http://127\\.0\\.0\\.1:${bound.port}`),
      'the startup line names the interface from BIND_HOST'
    );
  } finally {
    bound.child.kill('SIGTERM');
  }

  const unset = await startServer({});
  try {
    assert.equal(unset.response.status, 200, 'without BIND_HOST the server still answers on loopback');
    assert.match(unset.output.join(''), new RegExp(`running on http://localhost:${unset.port}`));
  } finally {
    unset.child.kill('SIGTERM');
  }

  console.log('Bind host tests passed');
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
