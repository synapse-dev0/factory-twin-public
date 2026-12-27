# 架构索引

原型使用 Vite、React 和 Three.js。下表的业务文件均位于 `src/rig/`，入口和公用资源另列。

| 关注点 | 阅读入口 | 核对内容 |
| --- | --- | --- |
| 启动、引导与容错 | src/main.jsx、App.jsx、ErrorBoundary.jsx、webglGuard.js、campusOnboarding.js、rdLearning.js | 字体加载、首帧、错误兜底、本机进度、上下文恢复和资源释放 |
| 工厂、车间与渲染 | view.js、workshopView.js、cells.js、frames.js、programWarmup.js、weldStudio.js、projectStudio.js | 相机、预热、剖视、按需子视口、像素预算、工序实例和资源生命周期 |
| 厂区导航 | CampusGuide.jsx、CampusHud.jsx、FactoryMap.jsx、RegionalMap.jsx | 可选新手探索、情境提示、全厂导航、厂区导览和两地切换 |
| 研发与工程中心 | researchFloor.js、EngineeringFloor.jsx、DepartmentDesk.jsx、RdExplorer.jsx、engineeringFlow.js | 部门入口、输入与输出、版次信息、新手探索和交接路径 |
| 设计与工艺 | workbench.js、designPolicy.js、processPlan.js、processTooling.js | 设计定义、物料清单、图纸、工序、夹具和检验依据 |
| 套料与下料 | batchOrders.js、sheetSearch.js、ncPlan.js、trialRequests.js、cutFlow.js | 多工单需求、试排与正式排样、板材、程序和切割仿真 |
| 自动化与项目 | weldStudy.js、projectPlan.js、projectControl.js、projectBridge.js、AutomationBench.jsx、ProjectPilot.jsx | 机器人验证、工程变更、试制协调和评审关口 |
| 制造办公室与执行 | coordination.js、Coordination.jsx、ManufacturingPanel.jsx、factoryOrders.js、shopExecution.js、supplyLedger.js | 物料准备、计划、派工、报工、暂停、返修、复验和交付预测 |
| 生产追溯 | productionLink.js、ProductionTrace.jsx、ProjectEvidence.jsx | 订单、图号、版次和序列号；试制验收、量产签发和旧版隔离 |

## 需要一起检查的路径

**从页面到画面**　`src/main.jsx` 在字体加载期间预读模型与环境光，字体准备后挂载 `App`。`App` 将状态读取和动作交给 `createWorld`。`view.js` 绘制首帧后通知 `onPlantPaint`，加载遮罩随状态退出。支持首帧信号的渲染器无需等待动画循环，其他实现保留就绪回退。预热应让位于交互，演示缓存不得替代真实下发的任务。

**从设计到生产**　产品定义和工艺约束可用于工程试排，工厂工单可驱动正式混排。验证时沿相同的订单、零件、版本核对研发成果、制造办公室接收、工序输入和回执。试制验收、量产签发和制造办公室签收是不同决策。项目协调与自动化验证可独立介入，五个部门没有统一的强制串行顺序。

**从引导到工作**　厂区和研发中心的新手探索均为可选的本机进度记录。它们可以快捷跳转和显示提示，但不得签发、排产、派工、批准或改变业务状态。重置引导后，订单、计划和版次应保持不变。情境提示和结果回执应避让当前任务，不得遮挡正在操作的场景。

## 测试与交付

`tests/*.test.mjs` 覆盖业务计算、组件、场景、新手引导、生产追溯、稳定性和交付。Node 测试不能测出用户电脑上的 GPU 首次编译停顿，交互验收要求见 [CONTRIBUTING.md](./CONTRIBUTING.md)。Factory CI 在 Node.js 24 上执行生产构建和 Node 测试，再校验 Sites 输出约定。离线打包是独立操作。
