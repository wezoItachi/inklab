# 依赖检查记录

2027-01-01 复核 GitHub Quality 53124733045。冻结安装与生产依赖审计通过，完整审计已无 semver 告警，但 ws 8.23.0 命中 GHSA-rx28-c24h-x234、GHSA-w7p6-25gg-jppr、GHSA-8862-65x6-997w 和 GHSA-25qv-j4h4-x525。开发工具链统一更新至 8.23.4，锁文件完整性值交叉核对 Vite、Vitest 与 Playwright 上游锁文件。保留安装脚本白名单、最低发布时间与完整审计。此更新仍待联网冻结安装及审计复验。

2026-12-11 开发工具兼容批次：`@cloudflare/vite-plugin` 1.72.0、`@cloudflare/workers-types` 5.20261202.1、`@vitejs/plugin-react` 6.3.1、`@vitejs/plugin-rsc` 0.5.41、`oxlint` 1.95.0、Vite 8.4.1 与 `wrangler` 4.170.0 按同一锁文件升级；`oxfmt` 继续固定为 0.81.0。Cloudflare 插件与 Wrangler 使用上游要求的配套版本，没有拆开升级。Oxlint 1.79 起把原先的 `react/react-compiler` 合并规则拆为逐类规则；项目继续启用 React 插件的 `correctness` 类，并显式启用不属于该类但同属上游推荐集的 `react/unsupported-syntax`，没有通过删除 React Compiler 保护来绕过新版本。生产与完整开发依赖审计均为 `No known vulnerabilities found`；580 项测试、覆盖率门槛、生产构建、客户端包体、生产预览、153 个生产许可证包版本组合、当前文件与全部可达 Git 历史公开扫描均通过。Vite 8.4.1 新增的三个函数式分包组命名提示来自 vinext 1.4.7 内部配置，只影响构建计时报告的标签，项目不覆盖框架内部输出配置来压掉提示。

2026-12-06 例行复核：按当前锁文件联网查询生产依赖树，23:04 再次确认结果为 `No known vulnerabilities found`。同轮 580 项测试、覆盖率门槛、生产构建、客户端包体、生产预览、许可证组合、当前文件与全部可达 Git 历史公开扫描均通过；没有变更依赖、覆盖规则或风险例外。全部 GitHub Actions 工作流还统一要求最小权限、任务超时、固定第三方动作提交与关闭检出凭据。

2026-12-05 例行复核：按当前锁文件重新执行生产依赖审计，结果仍为 `No known vulnerabilities found`；完整发布门禁、生产预览、客户端包体、许可证组合与全部可达 Git 历史公开扫描同日通过。本次没有变更依赖或覆盖规则。

2026-12-02 工具链安全补充：项目与 Quality CI 的 pnpm 从 11.19.0 固定升级到 11.29.0。11.28.13 先修复 registry 变更后复用旧验证结果、跳过 `minimumReleaseAge` 与 `trustPolicy` 重验的问题；11.29.0 继续禁止从配置文件读取 OTP，拒绝注册表包声明本地文件依赖，并收紧配置校验。项目保持 pnpm 11 主版本，并在 `pnpm-workspace.yaml` **显式设置** `minimumReleaseAge: 1440`，不依赖不同 pnpm 发行版的默认值，也不混入 pnpm 12 迁移；公开门禁会阻止本地声明、最小发布时间或 CI 版本退回未复核基线。

2026-12-06 配置复核：仓库曾只在文档中描述“一天最小发布时间保护”，项目配置读取结果实际为未定义。本轮已将 1440 分钟写入版本控制并加入回归测试；它只影响以后解析尚未进入锁文件的新版本，不会改写当前锁文件或已核验依赖。Codex 桌面本轮提供的本地 pnpm 为 11.25.0，低于仓库与 CI 固定的 11.29.0，因此本地完整门禁结果只能证明代码兼容；正式依赖安装与质量工作流仍以仓库声明的 11.29.0 为准。

同轮把依赖安装脚本权限固定为 `esbuild`、`sharp` 与 `workerd` 三项明确允许列表；新增包不能只靠修改配置取得构建脚本执行权，必须同步经过公开门禁与依赖复核。

2026-12-02 兼容性批次：Tailwind CSS 与 PostCSS 插件更新到 4.3.5，Vite 更新到 8.4.0，React 插件同步到 6.3.0。类型检查、445 项测试与覆盖率门槛、生产构建、客户端包体、本地生产预览和来源／隐私边界均按同一锁文件复核；许可证族没有新增，MIT 包版本组合由 126 变为 127。`lucide-react` 1.84.0 仍会让当前 vinext 跳过图标 barrel 优化，因此恢复已验证的 1.31.0，不用“构建能完成”掩盖兼容性退步。`oxlint` 1.96.0 移除了当前启用的 React Compiler 规则，也继续保持 1.76.0，待规则迁移独立处理。Node 类型与 TypeScript 的跨主版本更新不进入本批。

Dependabot 只忽略上述两个已经复现问题的准确版本，并继续允许后续版本重新进入更新队列；TypeScript 与 Node 类型的跨主版本更新保持独立批次，避免与普通兼容更新混在同一组中。

2026-12-02 跨平台补充：Windows 本地把 Sharp 原生运行时报告为一个 `Apache-2.0 AND LGPL-3.0-or-later` 组合包，Linux CI 则把同一运行时拆成一个 Apache 包和一个 LGPL 包，导致旧版按许可证族直接计数的门禁在 Linux 上误报。检查现会先确认原生包恰好符合已复核的单包或双包结构，再归并为一个 Sharp 平台运行时；其余许可证族仍精确比较。修复后的 GitHub Quality 与 CodeQL 均通过，未通过放宽数量范围绕过新增许可。

2026-12-02 再次追加：npm 新公告 GHSA-6jpm-p5cq-9q44 将 `terser >=5.0.0 <5.51.3` 标为中危 source map 源码内容泄漏风险。当前 React Server DOM／webpack、Vite 与 vinext 的 14 条路径共同解析到 5.51.2；已通过 `pnpm-workspace.yaml` 统一覆盖到修复版 5.51.3，并由公开门禁阻止静默回退。客户端成品原本就不发布 `.map` 文件，包体门禁现也会拒绝浏览器目录中的 source map 文件或引用；生产构建链仍按公告修复，不以现有输出恰好未暴露来代替依赖升级。

2026-12-02 追加安全复核：npm 新公告 GHSA-37g9-w4hg-h9qr 将 `ws >=8.0.0 <8.23.0` 标为高危内存耗尽风险。当前 Cloudflare Vite 插件与两条 Miniflare 链分别解析到 8.21.0／8.22.0；在上游尚未发布新的直接版本时，已通过 `pnpm-workspace.yaml` 把传递依赖统一覆盖到 8.23.0。`pnpm why ws` 只剩一个 8.23.0 实例，完整 `pnpm audit` 恢复为 `No known vulnerabilities found`。该依赖只用于开发／构建工具链，不进入浏览器包，但仍按高危公告处理。

2026-12-02 补充：再次核对 npm 注册表，合并 `@cloudflare/workers-types` 5.20261129.1、`@vitejs/plugin-rsc` 0.5.40、`oxfmt` 0.81.0、`wrangler` 4.169.1，以及同主版本的 `@types/node` 22.20.7。完整发布门禁、生产预览、包体边界和 Git 历史公开检查均通过，`pnpm audit --prod --audit-level moderate` 仍未发现已知漏洞。Tailwind、Vite、TypeScript、Node 类型及 React 插件的跨主版本更新继续留给独立兼容性批次；`lucide-react` 继续保留已验证的 1.31.0。

2026-11-29 补充：生产依赖更新检查只发现 `lucide-react` 落后。试升 1.82.0 后，当前 vinext 无法解析其部分 barrel 导出，虽能完成构建，但转换模块从约 300 个增加到 2400 多个并产生大量跳过优化警告，因此恢复 1.31.0。现有版本重新审计无已知漏洞，许可证为 ISC；待 vinext 导入优化兼容后再单独升级。

同日只跟进了 `@cloudflare/workers-types` 与 `oxlint-tsgolint` 的补丁版本。Node 类型继续固定在 22 主版本，TypeScript 继续固定在 5.9，Tailwind、Vite 与相关插件的较大更新留给独立兼容性批次，不和公开前收尾混合。

- 最近复核：2026-12-11
- 范围：`pnpm audit` 与 `pnpm audit --prod`
- 当前结果：生产与完整开发依赖树均未发现已知漏洞。新出现的 68 项开发工具告警已通过移除未使用工具及升级本地构建链清除。

## 已处理

- 未被组件或脚本调用的 `shadcn` CLI、`components.json`、样式合并工具和唯一的旧脚手架辅助文件均已移除；未来确需引入生成式组件工具时再单独复核其版本、依赖和产物。
- `oxfmt` 已继续升级到 0.81.0，退出含已知远程代码执行公告的旧版 `tinypool` 依赖链。
- Cloudflare Vite 插件、Workers 类型与 Wrangler 升级到同一轮可用版本，退出旧版 Miniflare／Undici 安全公告依赖链；本地生产预览仍按项目内 `.wrangler` 状态目录运行。
- Cloudflare／Miniflare 间接使用的 `ws` 统一锁定到 8.23.4，退出 GHSA-37g9-w4hg-h9qr 高危内存耗尽范围；公开门禁会阻止覆盖规则静默回退。
- React Server DOM／webpack、Vite 与 vinext 构建链间接使用的 `terser` 统一锁定到 5.51.3，退出 GHSA-6jpm-p5cq-9q44 中危 source map 源码内容泄漏范围；公开门禁会阻止覆盖规则静默回退。
- 移除未引用的 UI 脚手架运行时、样式合并工具与动画样式包；生产许可证组合和精确安装数量以当前锁文件及 `pnpm licenses list --prod` 为准，Sharp 的平台原生包按已复核结构归并后比较，重新审计仍未发现已知漏洞。
- React、React DOM 与 React Server DOM 升级到 19.3.1。
- vinext 升级到 1.4.7，Vite 更新到 8.4.0，并采用已完成同条件构建对照的 `@vitejs/plugin-rsc` 0.5.40；生产预览已验证 `next.config.ts` 响应头会真实下发。
- 对已有兼容补丁的 `fast-uri`、`fflate`、`source-map-js` 和 PostCSS 统一锁定安全版本。

## 已退出当前依赖图

1. `braces`（曾为 high，GHSA-vfj7-8cjw-p6xm）：此前来自 vinext 的间接开发工具链；2026-11-29 的生产依赖审计已不再报告。
2. `esbuild`（曾为 low，GHSA-g7r4-m6w7-qqqr）：此前来自 React Server DOM / webpack 工具链；2026-11-29 的生产依赖审计已不再报告。

## 持续维护建议

- 保持本地开发服务器只监听回环地址，不向公网开放。
- 在每次部署前和依赖更新后重跑生产依赖审计。
- 持续集成会同时审计生产与开发依赖；构建、格式化或本地预览工具出现高风险公告时也会阻止质量检查静默通过。
- 关注 vinext、vite-plugin-commonjs、React Server DOM / webpack 的补丁更新；补丁发布后先更新锁文件，再完成测试、类型检查、lint 和生产构建。
- 依赖许可证清单已经单独导出并完成人工分类；新增依赖时仍须重新生成并检查。本记录不把漏洞审计误写成许可证审计。

## 当前已知的非阻断构建提示

- Cloudflare 本地运行环境会在开发模式记录 React 调试栈重建所需 `eval()` 不受支持；即使响应头临时加入 `unsafe-eval`，运行时仍会拒绝，因此它不是站点 CSP 配置错误。生产构建不会使用该调试路径，不应为了隐藏提示而放宽正式安全策略。
- vinext 1.4.7 / `@vitejs/plugin-rsc` 0.5.40 在 RSC 虚拟模块与异步本地存储转换阶段会输出 sourcemap 不完整提示；它来自框架生成模块，不是 INKLAB 源码的类型或运行错误。生产构建、真实预览与错误恢复分包检查仍全部通过。
- vinext 同时静态和动态引用框架布局、404 与默认错误边界时会提示动态导入无法进一步拆包；当前自定义根错误恢复脚本仍由产物门禁确认存在。
- vinext 交给 Vite / Rolldown 的三个函数式分包组目前没有提供 `debugName`，因此构建时会提示计时报告无法显示组名；这只影响构建日志的性能分组标签，不影响输出文件名、运行时加载或现有按需模块边界。该配置属于框架插件生成项，INKLAB 不通过覆盖内部输出配置来压掉提示。
- 生成后的完整主武参数模块未压缩体积超过 Vite 的通用 500 kB 提示线，但 gzip 约 25 kB，且不会进入鲑鱼跑、百科、玩家方案、操作实验或通用规划的按需模块。仓库使用独立体积门禁跟踪首页、样式、实验分区与该数据库，不能用提高全局告警阈值掩盖回归。

## 2026-10-18 复核

- `pnpm audit --prod` 仍报告相同的 2 项：`braces` 1 项 high、`esbuild` 1 项 low；没有出现新的生产依赖漏洞。
- `braces` 公告仍未提供已发布的修复版本，项目不使用其处理不受信任 glob 输入。
- `esbuild` 风险仍限于开发服务器暴露场景；本地服务继续只监听回环地址，公开仓库不等于公开开发服务器。
- 已导出并人工分类生产依赖许可证，结果见[生产依赖许可证检查](THIRD_PARTY_LICENSES.md)。未发现缺失许可证字段或明显阻止公开源码的条款。

## 2026-10-20 公开前复核

- `pnpm audit --prod` 仍为相同的 2 项：`braces` 1 项 high、`esbuild` 1 项 low，没有新增生产依赖漏洞。
- `braces` 公告仍标记为没有已发布修复版本；当前产品不接受用户提供的 glob 表达式，也不把相关开发工具作为公开服务运行。
- `esbuild` 已有 `0.28.1` 修复版，但当前 7 条依赖路径由 vinext、Vite 与 React Server DOM 工具链间接约束；在兼容上游升级前不强行覆盖。开发服务器继续只监听本机回环地址。
- 测试、类型检查、lint、生产构建与完整 Git 历史隐私扫描在同日全部通过。上述两项已知风险继续记录，不阻塞“只公开源码、尚不部署网站”的动作。

## 2026-11-29 复核

- 在 npm 官方安全公告接口上执行 `pnpm audit --prod --audit-level moderate`，结果为 `No known vulnerabilities found`。
- 精简未引用依赖并更新锁文件后再次执行同一审计，结果仍为 `No known vulnerabilities found`；生产许可证清单已同步重导出。
- 升级 vinext、React 与 RSC 兼容组后第三次执行同一审计，结果仍为 `No known vulnerabilities found`；客户端按需分包、主武参数包边界和本地生产预览均通过。
- 此结果只代表执行当时的已知公告与当前锁文件，不表示未来不会出现新公告；部署前和依赖更新后仍须重跑。
- 同轮测试、类型检查、lint、生产构建、客户端包边界检查、当前文件与完整 Git 历史隐私扫描均通过。
