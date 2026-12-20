import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getAboutProfile, listProjects } from "@/lib/aboutStore";
import {
  ACCESS_REQUEST_STATUSES,
  approveAccessRequest,
  listAccessRequestSummaries,
  rejectAccessRequest,
} from "@/lib/accessRequestStore";
import { PHOTO_PAGE_SIZE, THOUGHT_PAGE_SIZE } from "@/lib/paging";
import { fetchPhotoList } from "@/lib/photoListStore";
import { resolveSiteUrl } from "@/lib/siteUrl";
import { fetchThoughtList } from "@/lib/thoughtListStore";
import { createThought } from "@/lib/thoughtStore";

type ToolResult = { data: unknown } | { error: string };

type McpTool<S extends z.ZodRawShape = z.ZodRawShape> = {
  name: string;
  description: string;
  readOnly: boolean;
  inputSchema: S;
  handler: (args: z.infer<z.ZodObject<S>>) => Promise<ToolResult>;
};

const tool = <S extends z.ZodRawShape>(definition: McpTool<S>) =>
  definition as unknown as McpTool;

const siteUrl = () => resolveSiteUrl(process.env);
const pageInput = z.number().int().min(1).default(1).describe("1-based page number");
const pageParams = (page: number, size: number) =>
  new URLSearchParams({ limit: String(size), offset: String((page - 1) * size) });

type Paged<T> = { items: T[]; total: number; hasMore: boolean };

export const MCP_TOOLS: McpTool[] = [
  tool({
    name: "list_thoughts",
    description:
      "List thoughts (blog posts), newest first with pinned ones on top, including private ones. Returns a page of {id, title, excerpt, category, isPublic, isPinned, createdAt} plus total and hasMore.",
    readOnly: true,
    inputSchema: {
      query: z.string().optional().describe("Case-insensitive text to find in titles and bodies"),
      categoryId: z.string().optional().describe('Category id from list_categories, or "uncategorized"'),
      page: pageInput,
      locale: z.enum(["zh", "en", "fr"]).default("zh").describe("Language of title and excerpt"),
    },
    handler: async ({ query, categoryId, page, locale }) => {
      const params = pageParams(page, THOUGHT_PAGE_SIZE);
      params.set("locale", locale);
      params.set("excerpt", "1");
      if (query) params.set("q", query);
      if (categoryId) params.set("category", categoryId);
      const list = (await fetchThoughtList(params, { admin: true })) as Paged<{
        id: string;
        title: string;
        content: string;
        category: { name: string } | null;
        isPublic: boolean;
        isPinned: boolean;
        createdAt: Date;
      }>;
      return {
        data: {
          total: list.total,
          hasMore: list.hasMore,
          items: list.items.map((t) => ({
            id: t.id,
            title: t.title,
            excerpt: t.content,
            category: t.category?.name ?? null,
            isPublic: t.isPublic,
            isPinned: t.isPinned,
            createdAt: t.createdAt,
          })),
        },
      };
    },
  }),
  tool({
    name: "get_thought",
    description:
      "Get one thought by id. Returns its full Chinese title and content, English and French translations when present, category, isPublic, createdAt and public URL.",
    readOnly: true,
    inputSchema: { id: z.string().describe("Thought id") },
    handler: async ({ id }) => {
      const thought = await prisma.thought.findUnique({
        where: { id },
        select: {
          id: true,
          title: true,
          content: true,
          titleEn: true,
          contentEn: true,
          titleFr: true,
          contentFr: true,
          isPublic: true,
          createdAt: true,
          category: { select: { id: true, name: true } },
        },
      });
      if (!thought) return { error: `No thought with id "${id}".` };
      return { data: { ...thought, url: `${siteUrl()}/thoughts/${thought.id}` } };
    },
  }),
  tool({
    name: "list_categories",
    description: "List thought categories. Returns [{id, name}] sorted by name.",
    readOnly: true,
    inputSchema: {},
    handler: async () => ({
      data: await prisma.thoughtCategory.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    }),
  }),
  tool({
    name: "list_photos",
    description:
      "List photos, newest first, including private ones. Returns a page of {id, caption, isPublic, siteSlot, url, createdAt} plus total and hasMore. siteSlot is set when the photo is placed on the home or about page.",
    readOnly: true,
    inputSchema: { page: pageInput },
    handler: async ({ page }) => {
      const list = (await fetchPhotoList(pageParams(page, PHOTO_PAGE_SIZE), {
        admin: true,
        viewer: true,
      })) as Paged<{
        id: string;
        filename: string;
        caption: string | null;
        isPublic: boolean;
        siteSlot: string | null;
        createdAt: Date;
      }>;
      return {
        data: {
          total: list.total,
          hasMore: list.hasMore,
          items: list.items.map((p) => ({
            id: p.id,
            caption: p.caption,
            isPublic: p.isPublic,
            siteSlot: p.siteSlot,
            url: new URL(p.filename, siteUrl()).toString(),
            createdAt: p.createdAt,
          })),
        },
      };
    },
  }),
  tool({
    name: "get_about",
    description:
      "Get the About page. Returns the profile (each text field as {zh, en, fr}) and the visible projects in display order.",
    readOnly: true,
    inputSchema: {},
    handler: async () => ({
      data: {
        profile: await getAboutProfile(),
        projects: await listProjects({ includeHidden: false }),
      },
    }),
  }),
  tool({
    name: "create_thought",
    description:
      "Create a thought and publish it to the live site (visible to approved visitors unless isPublic is false). Write in Chinese; English and French translations are generated. Returns {id, title, isPublic, url}.",
    readOnly: false,
    inputSchema: {
      title: z.string().trim().min(1),
      content: z.string().trim().min(1).describe("Body text; Markdown-style **bold** is supported"),
      isPublic: z.boolean().default(true),
      categoryId: z.string().optional().describe("Category id from list_categories"),
    },
    handler: async (input) => {
      const thought = await createThought(input);
      if (!thought) return { error: `No category with id "${input.categoryId}".` };
      return {
        data: {
          id: thought.id,
          title: thought.title,
          isPublic: thought.isPublic,
          url: `${siteUrl()}/thoughts/${thought.id}`,
        },
      };
    },
  }),
  tool({
    name: "list_access_requests",
    description:
      "List visitor requests for access to the site, newest first. Returns [{id, name, message, status, createdAt}].",
    readOnly: true,
    inputSchema: {
      status: z.enum([...ACCESS_REQUEST_STATUSES, "all"]).default("pending"),
    },
    handler: async ({ status }) => ({ data: await listAccessRequestSummaries(status) }),
  }),
  tool({
    name: "approve_access_request",
    description:
      "Approve an access request on the live site, granting that visitor access. Returns {name, accessLink}; send the link to the visitor.",
    readOnly: false,
    inputSchema: { id: z.string().describe("Access request id") },
    handler: async ({ id }) => {
      const approved = await approveAccessRequest(id);
      if (!approved) return { error: `No access request with id "${id}".` };
      return {
        data: { name: approved.name, accessLink: `${siteUrl()}/verify?token=${approved.token}` },
      };
    },
  }),
  tool({
    name: "reject_access_request",
    description:
      "Reject an access request on the live site, revoking any access link it had. Returns {name, status}.",
    readOnly: false,
    inputSchema: { id: z.string().describe("Access request id") },
    handler: async ({ id }) => {
      const rejected = await rejectAccessRequest(id);
      if (!rejected) return { error: `No access request with id "${id}".` };
      return { data: { name: rejected.name, status: "rejected" } };
    },
  }),
];

export function createMcpServer(): McpServer {
  const server = new McpServer({ name: "personal-website", version: "1.0.0" });
  for (const t of MCP_TOOLS) {
    server.registerTool(
      t.name,
      {
        description: t.description,
        inputSchema: t.inputSchema,
        annotations: { readOnlyHint: t.readOnly },
      },
      async (args) => {
        const result = await t.handler(args);
        return "error" in result
          ? { isError: true, content: [{ type: "text" as const, text: result.error }] }
          : { content: [{ type: "text" as const, text: JSON.stringify(result.data) }] };
      }
    );
  }
  return server;
}
