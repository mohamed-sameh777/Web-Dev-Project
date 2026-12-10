const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const Community = require('../models/Community');
const communityRoutes = require('../routes/commRoutes');

test('community writes use JWT identity and preserve moderator membership', async (t) => {
  const secret = 'test-community-membership';
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  });

  const creator = '656565656565656565656565';
  const member = '656565656565656565656566';
  const moderator = '656565656565656565656567';
  let community;

  t.mock.method(Community, 'findOne', async ({ name }) =>
    community?.name === name ? community : null
  );
  t.mock.method(Community, 'create', async (data) => {
    community = data;
    return community;
  });
  t.mock.method(Community, 'findOneAndUpdate', async (filter, update) => {
    if (
      community?.name !== filter.name ||
      community.creator === filter.creator?.$ne ||
      community.moderators.includes(filter.moderators?.$ne)
    ) {
      return null;
    }

    if (update.$addToSet) {
      community.members = [...new Set([...community.members, update.$addToSet.members])];
    } else {
      community.members = community.members.filter((id) => id !== update.$pull.members);
    }
    return community;
  });
  t.mock.method(Community, 'exists', async ({ name }) =>
    community?.name === name ? { _id: creator } : null
  );

  const app = express();
  app.use(express.json());
  app.use('/api/communities', communityRoutes);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/communities`;

  const post = (path, claims, body) => {
    const headers = { 'Content-Type': 'application/json' };
    if (claims) headers.Authorization = `Bearer ${jwt.sign(claims, secret)}`;
    return fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  };

  const data = { name: 'WebDev', userId: member };
  assert.equal((await post('/', null, data)).status, 401);
  assert.equal((await post(`/?userId=${member}`, {}, data)).status, 401);

  const created = await post('/', { id: creator }, data);
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), {
    name: 'webdev',
    creator,
    members: [creator],
    moderators: [creator],
  });

  community.members.push(moderator);
  community.moderators.push(moderator);
  const joined = await post('/webdev/join', { id: member }, { userId: creator });
  assert.equal(joined.status, 200);
  assert.deepEqual((await joined.json()).members, [creator, moderator, member]);

  const joinedAgain = await post('/webdev/join', { id: member });
  assert.equal(joinedAgain.status, 200);
  assert.deepEqual((await joinedAgain.json()).members, [creator, moderator, member]);

  const left = await post('/webdev/leave', { id: member }, { userId: moderator });
  assert.equal(left.status, 200);
  assert.deepEqual((await left.json()).members, [creator, moderator]);
  assert.equal((await post('/webdev/leave', { id: creator })).status, 403);
  assert.equal((await post('/webdev/leave', { id: moderator })).status, 403);
  assert.equal((await post('/missing/leave', { id: member })).status, 404);

  const reloaded = await fetch(`${baseUrl}/webdev`);
  assert.equal(reloaded.status, 200);
  assert.deepEqual((await reloaded.json()).members, [creator, moderator]);
});
