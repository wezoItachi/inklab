# Ver. 12.0.1 客户端热修复核对

最近核对：2026-12-15（首次记录：2026-11-29）

## 结论

- INKLAB 已核对兼容游戏客户端为 **Ver. 12.0.1**。
- 当前参数数据集仍为 **Ver. 12.0.0**，不得把其中字段批量改标成 12.0.1。
- 本次不重新导入武器、装备能力或鲑鱼跑参数。

## 证据

Nintendo 的 [Ver. 12.0.1 更新公告](https://support.nintendo.com/jp/switch/software_support/av5ja/1201.html)只记载蛮颓比赛（挑战）的匹配可能无法完成问题，并说明 Ver. 12.0.1 可与 Ver. 12.0.0 共用对战回放。公告没有列出武器、装备能力或鲑鱼跑平衡调整。

2026-12-06 再次检查 [`Leanny/splat3` 的版本索引](https://github.com/Leanny/splat3/blob/main/versions.json)（当次文件 blob `ff8dc9328bb9d144585e3126833f7bc90fe72c09`），最新参数目录仍为 `1200`，没有可供导入的 `1201` 参数快照。同日检查 Nintendo 的[当前更新入口](https://en-americas-support.nintendo.com/app/answers/detail/a_id/59461/)与[日文官方公告](https://support.nintendo.com/jp/switch/software_support/av5ja/1201.html)，两处仍把 Ver. 12.0.1 列为最新版，并只记载同一项匹配修复。

2026-12-15 复查时，任天堂[日文更新页](https://support.nintendo.com/jp/switch/software_support/av5ja/index.html)和美版支持页可查的最新公告仍为 12.0.1。Leanny 版本索引的 blob 未变，最新[提交 b669d55](https://github.com/Leanny/splat3/commit/b669d55e0eef1f1a7f18cb7468c636ed7746c189) 与本地对战及鲑鱼跑导入来源一致，未发现 1202 或 1203 快照。本地实时检查请求失败，本次通过官方公告与 GitHub 直接核对。

## 边界

这只能证明当前没有需要导入的新公开参数快照，也没有公告列出的平衡调整；不能据此声称所有未公开的内部值都经过逐字段比较。以后若上游出现 `1201` 或更新版本快照，应按固定提交、输入哈希和导入报告流程重新核对。
