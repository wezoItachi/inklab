# 依赖检查记录

- 最近复核：2026-11-29
- 范围：`pnpm audit` 与 `pnpm audit --prod`
- 当前结果：生产与完整开发依赖树均未发现已知漏洞。新出现的 68 项开发工具告警已通过移除未使用工具及升级本地构建链清除。

## 已处理

- 未被组件或脚本调用的 `shadcn` CLI 已从开发依赖移除；保留的 `components.json` 仅是无执行能力的组件布局配置，未来确需生成组件时再单独复核工具版本。
- `oxfmt` 升级到 0.80.0，退出含已知远程代码执行公告的旧版 `tinypool` 依赖链。
- Cloudflare Vite 插件、Workers 类型与 Wrangler 升级到同一轮可用版本，退出旧版 Miniflare／Undici 安全公告依赖链；本地生产预览仍按项目内 `.wrangler` 状态目录运行。
- 移除未引用的 UI 脚手架运行时与动画样式包，安装图减少 83 个包；生产许可证组合由 243 项降至 153 项，重新审计仍未发现已知漏洞。
- React、React DOM 与 React Server DOM 升级到 19.3.1。
- vinext 升级到 1.4.7，Vite 更新到 8.3.5，并采用 vinext 要求的 `@vitejs/plugin-rsc` 0.5.39；生产预览已验证 `next.config.ts` 响应头会真实下发。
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
