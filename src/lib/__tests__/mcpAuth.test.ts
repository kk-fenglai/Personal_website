import { test } from "node:test";
import assert from "node:assert/strict";
import { isAuthorizedBearer } from "../mcpAuth";

const KEY = "s3cret-key";

test("isAuthorizedBearer accepts the configured key as a bearer token", () => {
  assert.equal(isAuthorizedBearer(`Bearer ${KEY}`, KEY), true);
  assert.equal(isAuthorizedBearer(`bearer ${KEY}`, KEY), true);
});

test("isAuthorizedBearer rejects a wrong, partial or missing token", () => {
  assert.equal(isAuthorizedBearer("Bearer nope", KEY), false);
  assert.equal(isAuthorizedBearer(`Bearer ${KEY.slice(0, -1)}`, KEY), false);
  assert.equal(isAuthorizedBearer(KEY, KEY), false);
  assert.equal(isAuthorizedBearer("Bearer ", KEY), false);
  assert.equal(isAuthorizedBearer(null, KEY), false);
});

test("isAuthorizedBearer rejects everything when no key is configured", () => {
  assert.equal(isAuthorizedBearer("Bearer ", ""), false);
  assert.equal(isAuthorizedBearer("Bearer anything", undefined), false);
  assert.equal(isAuthorizedBearer("Bearer   ", "   "), false);
});
