import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_THOUGHTS,
  UNCATEGORIZED,
  countByCategory,
  filterThoughts,
  parseMergeTarget,
} from "../adminThoughtFilter";

const items = [
  { id: "a", title: "Claude 笔记", content: "关于模型", categoryId: "ai", isPublic: true },
  { id: "b", title: "读书", content: "提到了 CLAUDE 和别的", categoryId: "book", isPublic: false },
  { id: "c", title: "散步", content: "今天天气好", categoryId: null, isPublic: true },
  { id: "d", title: "模型评测", content: "跑分", categoryId: "ai", isPublic: false },
];

const ids = (list: { id: string }[]) => list.map((x) => x.id);
const everything = { category: ALL_THOUGHTS, visibility: "all", query: "" } as const;

test("filterThoughts returns everything when no filter is set", () => {
  assert.deepEqual(ids(filterThoughts(items, everything)), ["a", "b", "c", "d"]);
});

test("filterThoughts narrows to one category", () => {
  assert.deepEqual(ids(filterThoughts(items, { ...everything, category: "ai" })), ["a", "d"]);
});

test("filterThoughts can show only thoughts without a category", () => {
  assert.deepEqual(ids(filterThoughts(items, { ...everything, category: UNCATEGORIZED })), ["c"]);
});

test("filterThoughts narrows by visibility", () => {
  assert.deepEqual(ids(filterThoughts(items, { ...everything, visibility: "private" })), ["b", "d"]);
  assert.deepEqual(ids(filterThoughts(items, { ...everything, visibility: "public" })), ["a", "c"]);
});

test("filterThoughts searches title and content without caring about case", () => {
  assert.deepEqual(ids(filterThoughts(items, { ...everything, query: "claude" })), ["a", "b"]);
});

test("filterThoughts requires every search word to match", () => {
  assert.deepEqual(ids(filterThoughts(items, { ...everything, query: "  模型   claude " })), ["a"]);
});

test("filterThoughts combines category, visibility and search", () => {
  assert.deepEqual(
    ids(filterThoughts(items, { category: "ai", visibility: "private", query: "模型" })),
    ["d"]
  );
});

test("countByCategory counts each category and the uncategorized group", () => {
  const counts = countByCategory(items);
  assert.equal(counts.get("ai"), 2);
  assert.equal(counts.get("book"), 1);
  assert.equal(counts.get(UNCATEGORIZED), 1);
  assert.equal(counts.get("empty") ?? 0, 0);
});

test("parseMergeTarget accepts another category id", () => {
  assert.deepEqual(parseMergeTarget("src", { targetId: " dst " }), { ok: true, targetId: "dst" });
});

test("parseMergeTarget rejects a missing target and merging into itself", () => {
  assert.equal(parseMergeTarget("src", {}).ok, false);
  assert.equal(parseMergeTarget("src", { targetId: "" }).ok, false);
  assert.equal(parseMergeTarget("src", { targetId: "src" }).ok, false);
  assert.equal(parseMergeTarget("src", null).ok, false);
});
