import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MESSAGE_1_IDS,
  MESSAGE_APPS,
  filterMessageApps,
} from './messageCatalog';

test('Message 1 contains ONLY the exact 5 priority apps (WhatsApp default first, Telegram, Instagram, X, Gmail) and Signal is removed', () => {
  const message1 = filterMessageApps(MESSAGE_APPS, 'Message 1', '');
  assert.deepEqual(
    message1.map((a) => a.id),
    [...MESSAGE_1_IDS]
  );
  assert.equal(message1.length, 5);
  assert.equal(message1[0].id, 'whatsapp');
  assert.deepEqual(
    message1.map((a) => a.id),
    ['whatsapp', 'telegram', 'instagram', 'x-twitter', 'gmail']
  );

  // Signal has no official web client and must NOT exist anywhere in MESSAGE_APPS
  assert.equal(
    MESSAGE_APPS.some((a) => a.id === 'signal' || a.name.toLowerCase().includes('signal')),
    false
  );
});

test('Message 2 contains only verified official HTTPS web apps and search filters cleanly', () => {
  const message2 = filterMessageApps(MESSAGE_APPS, 'Message 2', '');
  assert.ok(message2.length >= 18);
  assert.ok(message2.every((a) => a.url.startsWith('https://')));

  const searchM1 = filterMessageApps(MESSAGE_APPS, 'Message 1', 'gmail');
  assert.equal(searchM1.length, 1);
  assert.equal(searchM1[0].id, 'gmail');

  const searchM2 = filterMessageApps(MESSAGE_APPS, 'Message 2', 'facebook');
  assert.equal(searchM2.length, 1);
  assert.equal(searchM2[0].id, 'facebook');
});
