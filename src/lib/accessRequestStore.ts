import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";

/** 批准访问申请并发放新的访问令牌；申请不存在时返回 null */
export async function approveAccessRequest(id: string) {
  const existing = await prisma.accessRequest.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return null;
  const token = randomBytes(16).toString("hex");
  const updated = await prisma.accessRequest.update({
    where: { id },
    data: { status: "approved", accessToken: token },
  });
  return { name: updated.name, token };
}

/** 拒绝访问申请并作废令牌；申请不存在时返回 null */
export async function rejectAccessRequest(id: string) {
  const existing = await prisma.accessRequest.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return null;
  const updated = await prisma.accessRequest.update({
    where: { id },
    data: { status: "rejected", accessToken: null },
  });
  return { name: updated.name };
}

export const ACCESS_REQUEST_STATUSES = ["pending", "approved", "rejected"] as const;
export type AccessRequestStatus = (typeof ACCESS_REQUEST_STATUSES)[number];

/** 不含联系方式和令牌的申请列表，供站外工具读取 */
export async function listAccessRequestSummaries(status: AccessRequestStatus | "all") {
  return prisma.accessRequest.findMany({
    where: status === "all" ? undefined : { status },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, message: true, status: true, createdAt: true },
  });
}
