#!/usr/bin/env node
/**
 * The operator's command line. It is a thin wrapper over the admin endpoints and holds no secrets
 * of its own beyond the bearer token: minting happens inside the Worker, because that is where
 * CODE_PEPPER lives and the point of the pepper is that it goes nowhere else.
 *
 *   HERTLS_API=http://localhost:8787 HERTLS_ADMIN_TOKEN=… node scripts/admin.mjs \
 *     mint --plan year --quantity 100 --origin https://hertls.app --channel taobao > batch.csv
 *
 *   … admin.mjs lookup 7K3M-9QRT-2XHV-8N4F
 *   … admin.mjs delete 7K3M-9QRT-2XHV-8N4F
 *   … admin.mjs revoke 7K3M-9QRT-2XHV-8N4F
 *
 *   … admin.mjs grant <username>     promote an existing account to operator
 *   … admin.mjs demote <username>
 */
const api = process.env.HERTLS_API ?? 'http://localhost:8787';
const token = process.env.HERTLS_ADMIN_TOKEN;

if (!token) {
  console.error('Set HERTLS_ADMIN_TOKEN. It must match the ADMIN_TOKEN secret on the Worker.');
  process.exit(2);
}

const [command, ...rest] = process.argv.slice(2);

/** `--plan year --quantity 100` -> { plan: 'year', quantity: 100 } */
function options(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index].replace(/^--/, '');
    const value = argv[index + 1];
    parsed[key] = /^\d+$/.test(value) ? Number(value) : value;
  }
  return parsed;
}

async function send(path, init) {
  const response = await fetch(`${api}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init?.body ? { 'content-type': 'application/json' } : {}) }
  });
  if (!response.ok) {
    console.error(`${response.status} ${await response.text()}`);
    process.exit(1);
  }
  return response;
}

switch (command) {
  case 'mint': {
    const parsed = options(rest);
    if (!parsed.plan || !parsed.quantity || !parsed.origin) {
      console.error('mint needs --plan month|year|lifetime --quantity N --origin https://…');
      process.exit(2);
    }
    const response = await send('/api/admin/batches', { method: 'POST', body: JSON.stringify(parsed) });
    // Straight to stdout so it can be redirected to a file. This is the only time these codes
    // exist in the clear; there is no endpoint that will print them again.
    process.stdout.write(await response.text());
    console.error('Codes are in this CSV and nowhere else. Losing it means reprinting the batch.');
    break;
  }
  case 'lookup': {
    const response = await send(`/api/admin/codes/${encodeURIComponent(rest[0] ?? '')}`);
    console.log(JSON.stringify(await response.json(), null, 2));
    break;
  }
  case 'revoke': {
    await send(`/api/admin/codes/${encodeURIComponent(rest[0] ?? '')}/revoke`, { method: 'POST' });
    console.log('Revoked. Entitlements already granted by this card are untouched.');
    break;
  }
  case 'delete': {
    await send(`/api/admin/codes/${encodeURIComponent(rest[0] ?? '')}`, { method: 'DELETE' });
    console.log('Deleted. Only an unused card can be deleted.');
    break;
  }
  case 'grant':
  case 'demote': {
    const username = rest[0];
    if (!username) {
      console.error(`${command} needs a username. Register the account through the app first.`);
      process.exit(2);
    }
    const role = command === 'grant' ? 'admin' : 'user';
    await send(`/api/admin/accounts/${encodeURIComponent(username)}/role`, {
      method: 'POST',
      body: JSON.stringify({ role })
    });
    console.log(`${username} is now ${role}.`);
    if (role === 'admin') {
      // Being an operator opens the minting surface. It is not an entitlement, and the paywall
      // does not know the difference between an operator and anyone else.
      console.log('This grants the admin surface, not unlimited exports — redeem a lifetime card for that.');
    }
    break;
  }
  default:
    console.error('Usage: admin.mjs mint|lookup|delete|revoke|grant|demote …');
    process.exit(2);
}
