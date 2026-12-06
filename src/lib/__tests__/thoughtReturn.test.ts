import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_RETURN, encodeReturn, returnPathFor } from "../thoughtReturn";
import { parseAdminView, serializeAdminView } from "../adminView";

test("returnPathFor gives back the list the reader came from", () => {
  const saved = encodeReturn("t1", "/thoughts?category=ai");
  assert.equal(returnPathFor("t1", saved), "/thoughts?category=ai");
  assert.equal(returnPathFor("t1", encodeReturn("t1", "/admin")), "/admin");
  assert.equal(returnPathFor("t1", encodeReturn("t1", "/timeline")), "/timeline");
});

test("returnPathFor ignores a path saved for a different thought", () => {
  assert.equal(returnPathFor("t2", encodeReturn("t1", "/admin")), DEFAULT_RETURN);
});

test("returnPathFor falls back when nothing usable is saved", () => {
  assert.equal(returnPathFor("t1", null), DEFAULT_RETURN);
  assert.equal(returnPathFor("t1", "not json"), DEFAULT_RETURN);
  assert.equal(returnPathFor("t1", "{}"), DEFAULT_RETURN);
});

test("returnPathFor refuses paths outside the site's own lists", () => {
  for (const path of ["https://evil.example", "//evil.example", "/thoughts/../admin/x", "/about", "/adminx"]) {
    assert.equal(returnPathFor("t1", encodeReturn("t1", path)), DEFAULT_RETURN, path);
  }
});

test("parseAdminView restores the saved tab and filter", () => {
  const saved = serializeAdminView({
    tab: "categories",
    filter: { category: "ai", visibility: "private", query: "模型" },
  });
  assert.deepEqual(parseAdminView(saved), {
    tab: "categories",
    filter: { category: "ai", visibility: "private", query: "模型" },
  });
});

test("parseAdminView falls back to the thought list with no filter", () => {
  const fresh = { tab: "thoughts", filter: { category: "", visibility: "all", query: "" } };
  assert.deepEqual(parseAdminView(null), fresh);
  assert.deepEqual(parseAdminView("oops"), fresh);
  assert.deepEqual(parseAdminView(JSON.stringify({ tab: "nope", filter: { visibility: 3 } })), fresh);
});
