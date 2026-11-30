
const { test } = require('node:test');
const assert = require('node:assert/strict');

const Community = require('../src/models/Community');
const isModerator = require('../src/middleware/isModerator');

const creatorId = '656565656565656565656565';
const memberId = '656565656565656565656566';
const moderatorId = '656565656565656565656567';

const mockCommunity = {
    name: 'mod_test_01',
    creator: creatorId,
    members: [creatorId, memberId, moderatorId],
    moderators: [creatorId, moderatorId],
};

function createResponse() {
    return {
        statusCode: 200,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        },
    };
}

// Test 1: Creator is authorized
test('Community creator is authorized', async (t) => {
    t.mock.method(Community, 'findOne', async () => mockCommunity);

    const req = {
        user: { id: creatorId },
        params: { name: 'mod_test_01' },
    };

    const res = createResponse();
    let nextCalled = false;

    await isModerator(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.community, mockCommunity);
});

// Test 2: Assigned moderator is authorized
test('Assigned moderator is authorized', async (t) => {
    t.mock.method(Community, 'findOne', async () => mockCommunity);

    const req = {
        user: { id: moderatorId },
        params: { name: 'mod_test_01' },
    };

    const res = createResponse();
    let nextCalled = false;

    await isModerator(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
});

// Test 3: Regular member is rejected
test('Regular member receives 403', async (t) => {
    t.mock.method(Community, 'findOne', async () => mockCommunity);

    const req = {
        user: { id: memberId },
        params: { name: 'mod_test_01' },
    };

    const res = createResponse();

    await isModerator(req, res, () => {
        assert.fail('Regular member must not be authorized');
    });

    assert.equal(res.statusCode, 403);
});

// Test 4: Unauthenticated user is rejected
test('Unauthenticated user receives 401', async () => {
    const req = {
        params: { name: 'mod_test_01' },
    };

    const res = createResponse();

    await isModerator(req, res, () => {
        assert.fail('Unauthenticated user must not be authorized');
    });

    assert.equal(res.statusCode, 401);
});

// Test 5: Community does not exist
test('Nonexistent community receives 404', async (t) => {
    t.mock.method(Community, 'findOne', async () => null);

    const req = {
        user: { id: creatorId },
        params: { name: 'nonexistent_community' },
    };

    const res = createResponse();

    await isModerator(req, res, () => {
        assert.fail('Community does not exist');
    });

    assert.equal(res.statusCode, 404);
});

// Test 6: Fake user ID in request body
test('User ID spoofing is rejected', async () => {
    const req = {
        body: { userId: creatorId },
        params: { name: 'mod_test_01' },
    };

    const res = createResponse();

    await isModerator(req, res, () => {
        assert.fail('Spoofed user ID must not be authorized');
    });

    assert.equal(res.statusCode, 401);
});
