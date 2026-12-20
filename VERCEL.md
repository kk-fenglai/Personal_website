# 使用 Vercel 部署（推荐）

本仓库默认采用 **Vercel（托管 Next.js）+ Neon（PostgreSQL）**。代码在 GitHub，每次 `git push` 可自动重新部署。

---

## 你需要准备

| 账号 | 用途 |
|------|------|
| [GitHub](https://github.com) | 已推送本仓库代码 |
| [Vercel](https://vercel.com) | 用 GitHub 登录，导入仓库 |
| [Neon](https://neon.tech) | 免费托管 PostgreSQL，拿连接串 |

---

## 第一步：在 Neon 建库

1. 打开 [Neon Console](https://console.neon.tech)，登录并 **Create project**。
2. 创建完成后，在 **Dashboard → Connection details** 里复制连接串。  
   - 一般形如：`postgresql://用户:密码@xxx.region.aws.neon.tech/neondb?sslmode=require`  
   - 若提供 **Pooled connection**（带 `-pooler` 的主机名），在 **Vercel 无服务器** 场景下可优先用 Pooled，减少连接数压力（以 Neon 文档为准）。
3. **不要**把密码提交到 Git；只在 Vercel 环境变量和本地 `.env` 里使用。

---

## 第二步：在 Vercel 导入项目

1. 打开 [vercel.com/new](https://vercel.com/new)，用 **Continue with GitHub** 授权。
2. **Import** 你的仓库（例如 `kk-fenglai/Personal_website`）。
3. **Framework Preset** 选 **Next.js**（一般会自动识别）。
4. **Root Directory** 若仓库根目录就是项目根，保持默认。
5. 先不要点 Deploy，先展开 **Environment Variables**，添加：

| Name | Value | 说明 |
|------|--------|------|
| `DATABASE_URL` | Neon 复制的完整连接串 | 建议含 `?sslmode=require` |
| `ADMIN_USERNAME` | 你的后台登录名 | 不要用过于简单的默认名 |
| `ADMIN_PASSWORD` | 强密码 | 生产环境务必改成长随机密码 |
| `LIBRETRANSLATE_URL` | （可选）LibreTranslate 实例根地址 | 默认 `https://libretranslate.com`；生产建议[自建](https://github.com/LibreTranslate/LibreTranslate)以免限流 |
| `LIBRETRANSLATE_API_KEY` | （可选）实例若要求 API Key | 公共实例一般留空 |
| `LIBRETRANSLATE_DISABLED` | （可选）设为 `true` 则关闭自动翻译 | 不填则启用（默认走公共 LibreTranslate） |

6. 每个变量建议勾选 **Production**、**Preview**、**Development**（至少 Production + Preview），避免预览部署连不上库。
7. 点击 **Deploy**，等待构建完成。

> 本仓库 `package.json` 里已有 `postinstall: prisma generate` 与 `build: prisma generate && next build`，Vercel 安装依赖后会生成 Prisma Client，构建一般无需再改命令。

---

## 第三步：首次同步数据库表结构

第一次连上 Neon 时，数据库是空的，需要把 Prisma 模型同步成表。

**做法 A（推荐，在本地执行）：**

1. 在本机项目里配置 `.env`，把 `DATABASE_URL` 设为 **与 Vercel 里相同的 Neon 连接串**（或单独建一个 Neon branch 仅用于开发，再对生产库执行一次 push）。
2. 执行：

   ```bash
   npx prisma db push
   ```

**做法 B：** 安装 [Vercel CLI](https://vercel.com/docs/cli) 后，拉取环境变量到本地再执行 `npx prisma db push`（需已绑定同一项目）。

同步成功后，打开 Vercel 提供的域名，随想、评论、相册、管理后台即可正常使用。

---

## 第四步：后续更新

- 代码改动后 `git push` 到 GitHub，Vercel 会自动触发新部署。
- **改了 `prisma/schema.prisma` 时**：不用手动操作。正式部署（`VERCEL_ENV=production`）的构建会先执行 `prisma db push` 同步表结构；预览部署不会动数据库。若改动会删数据（删表、删列），`db push` 会报错并让这次部署失败，线上保持旧版本，需要人工处理。

---

## 随想英/法翻译（LibreTranslate）

- 默认使用公共实例 **https://libretranslate.com**（有频率与稳定性限制）。生产环境建议在 **Vercel 同区域或自建 VPS** 部署 [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate)，并把 **`LIBRETRANSLATE_URL`** 设为你的实例根地址（不含末尾 `/`）。
- 若需 API Key，设置 **`LIBRETRANSLATE_API_KEY`**；若完全不想自动翻译，设 **`LIBRETRANSLATE_DISABLED=true`**。
- 数据库需已有翻译字段（执行过 **`npx prisma db push`**）后，**新建或编辑保存**随想时会写入英/法文；旧文章可在登录后台后请求 `POST /api/thoughts/文章id/translate` 补生成。

---

## 常见问题

### 构建失败 / Prisma 相关报错

- 确认 Vercel 里 `DATABASE_URL` 已配置，且 **Build** 环境也能读取（变量界面勾选 **Production** 时，注意 Preview 是否也要）。
- 连接串必须是 **PostgreSQL**，且 Neon 侧防火墙 / IP 策略允许 Vercel 访问（Neon 默认一般无需额外 IP 白名单）。

### 相册在 Vercel 上看不到 / 是空的

常见有 **三类原因**（可同时存在）：

1. **未配置 Vercel Blob**  
   服务器不能写 `public/uploads/`。请在 Vercel 项目 → **Storage → Blob** 创建存储，把 **`BLOB_READ_WRITE_TOKEN`** 加到环境变量后 **Redeploy**。否则在后台「上传照片」会失败，或库里仍是本地路径 `/uploads/...`，线上访问 404。

2. **图片地址是本地路径**  
   若在本地开发时上传，数据库里可能是 `/uploads/xxx.jpg`。这类文件 **不会** 随 Git 部署（已在 `.gitignore`），线上相册会空白或裂图。解决：在 Vercel 配好 Blob 后，到 **管理后台 → 上传照片** 重新上传（会得到 `https://….blob.vercel-storage.com/...` 地址）。

3. **照片被标成「站点展示图」**  
   公开相册 API 只返回 **`siteSlot` 为空** 的照片。首页大图、关于肖像、首页预览位用的图 **不会** 出现在 `/gallery`。若你只导入过 Stitch 站点图，相册页会显示「相册还是空的」——需在「上传照片」里单独上传仅供相册展示的图片。

构建后若图片仍不显示，确认 `next.config.ts` 已允许 `*.public.blob.vercel-storage.com`（本仓库已配置）。

### 相册上传后图片消失（旧说明）

Vercel 是无持久本地磁盘的，**`public/uploads/` 在重新部署后可能丢失**。生产环境请使用 **Vercel Blob**（见上）或对象存储。

### 自定义域名

在 Vercel 项目 **Settings → Domains** 里添加你的域名，按提示在域名 DNS 添加 CNAME / A 记录。

---

## 与本文档相关的其他文件

- **[DEPLOY.md](./DEPLOY.md)**：其他平台（Railway、VPS）、迁移与检查清单  
- **[GITHUB_DEPLOY.md](./GITHUB_DEPLOY.md)**：如何把代码推到 GitHub  
- **[.env.example](./.env.example)**：环境变量模板  
