# 架构索引

原型使用 Vite、React 和 Three.js。下表的业务文件均位于 `src/rig/`，入口和公用资源另列。

| 关注点 | 阅读入口 | 核对内容 |
| --- | --- | --- |
| 启动与首帧 | src/main.jsx、App.jsx、view.js、src/TwinMark.jsx、campus.css | 字体加载、状态、首帧回调、遮罩和错误提示 |
| 工厂与车间 | view.js、workshopView.js、cells.js、weldOptics.js、operators.js | 相机、预热、工序实例、材质及资源生命周期 |
| 研发与工程中心 | researchFloor.js、DepartmentDesk.jsx、engineeringFlow.js | 部门入口、输入来源、工程成果和版本 |
| 设计与工艺 | workbench.js、processPlan.js、processTooling.js | 设计定义、工序、夹具和检验依据 |
| 套料与下料 | batchOrders.js、sheetSearch.js、ncPlan.js、trialRequests.js | 多工单需求、试排、材料选择和加工程序 |
| 自动化与项目 | weldStudy.js、projectPlan.js、projectBridge.js | 工作站验证、工程变更、试制任务 |
| 制造协调与执行 | coordination.js、factoryOrders.js、FactoryLink.jsx、simulation.js | 接收、齐套、排产、工序执行和回执 |

## 两条需要一起检查的路径

**从页面到画面**　`src/main.jsx` 在字体加载期间预读模型与环境光，字体准备后挂载 `App`。`App` 将状态读取和动作交给 `createWorld`。`view.js` 绘制首帧后通知 `onPlantPaint`，加载遮罩随状态退出。支持首帧信号的渲染器无需等待动画循环，其他实现保留就绪回退。预热应让位于交互，演示缓存不得替代真实下发的任务。

**从设计到生产**　产品定义和工艺约束可用于工程试排，工厂工单可驱动正式混排。验证时沿相同的订单、零件、版本核对研发成果、制造办公室接收、工序输入和回执。项目协调与自动化验证可独立介入，五个部门没有统一的强制串行顺序。

## 测试与交付

`tests/*.test.mjs` 覆盖业务计算、组件、场景及交付。Node 测试不能测出用户电脑上的 GPU 首次编译停顿，交互验收要求见 [CONTRIBUTING.md](./CONTRIBUTING.md)。生产构建由 Vite 和 `scripts/prepare-sites-build.mjs` 输出客户端、worker 与托管配置。离线打包是独立操作。
