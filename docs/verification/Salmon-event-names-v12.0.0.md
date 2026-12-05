# 鲑鱼跑特殊事件与剧本术语简体中文核对（Ver. 12.0.0）

## 来源

- 上游：Leanny/splat3
- 固定提交：`b669d55e0eef1f1a7f18cb7468c636ed7746c189`
- 文件：`data/language/CNzh_unicode.json`
- SHA-256：`ba3ec03c9bc81ea8d7ed21df44b300a16fead3d31ebf58fee42d0afae9ffe390`
- 字段组：`CommonMsg/Glossary`

本记录只核对页面使用的事件名称与 `CoopScenario` 术语，不从名称文本推导事件机制、压力、出怪节奏或通关难度。页面中的“光蝇”“走私关”“场景代码”等社区称呼只能作为别名，主标题和表单优先使用下表的游戏内简体中文词干。

## 已核对名称

| 内部键               | 页面主标题     |
| -------------------- | -------------- |
| `CoopEvent_Rush`     | 狂潮           |
| `CoopEvent_Dozer`    | 烤架鱼进发     |
| `CoopEvent_Geyser`   | 寻找金鲑鱼     |
| `CoopEvent_Hakobiya` | 走私鱼来袭     |
| `CoopEvent_Missile`  | 大胖鱼大量出现 |
| `CoopEvent_Fog`      | 雾             |
| `CoopEvent_Tamaire`  | 泥鲑鱼喷发     |
| `CoopEvent_Relay`    | 巨型龙卷风     |
| `CoopScenario`       | 打工剧本       |

`lib/salmon-assessment.test.ts` 固定上述八个页面主标题及顺序；表单使用“打工剧本分享代码”表示游戏内打工剧本的可分享代码，不把“分享代码”冒充成上游独立本地化键。名称变化必须先更新本记录的版本、提交、文件哈希和字段，再调整界面。
