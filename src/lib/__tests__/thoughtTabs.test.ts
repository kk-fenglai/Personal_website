import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryTabs } from "../thoughtTabs";

const labels = { all: "全部", uncategorized: "无分类" };
const categories = [{ id: "ai", name: "AI" }];
const ids = (tabs: { id: string }[]) => tabs.map((x) => x.id);

test("categoryTabs hides the uncategorized tab when no thought lacks a category", () => {
  assert.deepEqual(ids(categoryTabs(categories, { uncategorizedCount: 0, selectedId: "all" }, labels)), ["all", "ai"]);
});

test("categoryTabs shows the uncategorized tab when some thoughts lack a category", () => {
  const tabs = categoryTabs(categories, { uncategorizedCount: 3, selectedId: "all" }, labels);
  assert.deepEqual(tabs, [
    { id: "all", label: "全部" },
    { id: "uncategorized", label: "无分类" },
    { id: "ai", label: "AI" },
  ]);
});

test("categoryTabs hides the uncategorized tab until the count is known", () => {
  assert.deepEqual(ids(categoryTabs(categories, { uncategorizedCount: null, selectedId: "all" }, labels)), ["all", "ai"]);
});

test("categoryTabs keeps the uncategorized tab while the reader is on it", () => {
  assert.deepEqual(
    ids(categoryTabs(categories, { uncategorizedCount: 0, selectedId: "uncategorized" }, labels)),
    ["all", "uncategorized", "ai"]
  );
});
