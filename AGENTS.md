# OnlineAdventCalendar (adventwithfriends-lat) 协作与分级验证规则

本文件为 `D:\HBCodeRepo\adventwithfriends-lat` 的项目级规则。日常开发与 AI Agent 修改代码后，必须按改动影响面分级验证，**禁止**因局部小改触发全量重建与全套测试。

## 分级验证边界

1. **L1 极速快检（API / 数据库 / Worker 业务或样式微调）**：
   - 仅运行 `npm run test:quick`（即 `node --test tests/api.test.mjs`），不触发 `build:gateway` 与 `export:gefeisites`。
2. **L2 页面与 SEO 校验（修改页面模板、文案、Blog 或元数据）**：
   - 运行 `npm run export:gefeisites` 与 `npm run test:seo`（若仅改静态构建未改网关，不重跑 `test:api`）。
3. **L3 发布前全量门禁（修改网关、导出脚本、核心路由或准备部署前）**：
   - 运行 `npm run test:release`（完整执行 `build:gateway && test:api && test:seo`）。
