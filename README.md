# Display Layout Switcher

Windows 显示器拓扑快速切换工具。Monarch 的 fork，补齐旋转、物理屏标识、前端测试套件等能力。

## 定位

单机自用的 Windows 工具。可视化编辑器 + 全局热键 快速切换显示器布局。一个布局 = 一组显示器拓扑状态（哪几台开关、谁是主、相对位置、各自分辨率/刷新率/方向/旋转）。

## 对比 Monarch 新增的功能

| 功能 | 说明 |
|---|---|
| **显示器旋转** | 每台显示器独立设置 0°/90°/180°/270°，画布预览同步交换宽高 |
| **物理屏标识** | 点击 Identify 按钮，每台活动显示器弹全屏数字覆盖层，3 秒自动关 |
| **前端测试套件** | vitest 40 个测试用例覆盖纯逻辑 + mock 后端集成 |

## 快速开始

```bash
pnpm install
pnpm tauri dev
```

环境变量 `MONARCH_FORCE_MOCK_BACKEND=1` 可强制使用模拟后端（无需多台显示器即可测试 UI）。

## 构建

```bash
pnpm tauri build --bundles msi
```

## 上游

本项目基于 [Monarch](https://github.com/Nuzair46/Monarch) (MIT) fork，在其架构上补齐缺失能力。Monarch 的原始功能包括：显示器拓扑开关、主从切换、相对位置拖拽、10 秒回滚确认、全局热键、预设管理、开机自启、壁纸/伽马补偿自动保存恢复。

## 许可证

MIT © 2026 Nuzair46 (上游) & ID-VerNe (fork 新增改动)