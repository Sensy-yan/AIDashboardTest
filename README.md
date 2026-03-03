# DataLens AI — SaaS 智能报表平台

## 项目概述
- **名称**: DataLens AI
- **目标**: 基于 PostgreSQL 数据库，通过自然语言描述自动生成专业的 SaaS 业务数据报表
- **AI 引擎**: MiniMax API（MiniMax-M2.5 模型，兼容 OpenAI SDK）
- **数据库**: PostgreSQL，包含 SaaS 公司过去 12 个月（2024年3月 - 2025年2月）的完整经营财务数据

## 访问地址
- **本地服务**: http://localhost:3000
- **健康检查**: http://localhost:3000/api/health

## 核心功能

### ✅ 已完成功能
1. **🤖 AI 智能报表生成** - 输入自然语言，AI 自动生成包含 SQL 的报表规格
2. **📊 多类型图表渲染** - 支持折线图、柱状图、面积图、饼图、组合图、数据表
3. **💡 AI 业务洞察** - 自动分析数据并生成 3-5 条中文业务洞察
4. **🔑 运行时 API Key 配置** - 无需重启服务，通过前端动态注入 MiniMax API Key
5. **📋 KPI 卡片展示** - 自动生成关键指标卡片（支持货币/百分比/数字/比率格式化）
6. **📈 数据总览面板** - 展示 MRR/ARR/客户数/流失率等核心指标
7. **📂 报表历史记录** - 浏览器端保存已生成的报表
8. **🛡️ SQL 安全验证** - 只允许 SELECT 查询，防止 SQL 注入

### ⚠️ 未实现功能
- 用户认证与多租户隔离
- 报表持久化存储（当前仅内存中）
- PDF/图片导出
- 报表共享链接
- 报表定时刷新

## API 端点

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/health` | 健康检查（含 DB 和 AI 状态） |
| GET | `/api/overview` | 数据库核心指标汇总 |
| GET | `/api/config` | 获取 AI 配置状态 |
| POST | `/api/config` | 设置 MiniMax API Key（body: {apiKey, baseURL}）|
| POST | `/api/generate-report` | 生成报表（body: {request: "自然语言描述"}）|
| GET | `/api/examples` | 获取示例报表提示词列表 |

## 数据架构

### 数据模型（8张表）
| 表名 | 描述 | 数据量 |
|------|------|--------|
| `plans` | 套餐/产品定义 | 4 条 |
| `customers` | 客户数据 | ~850 条 |
| `monthly_revenue` | 月度收入（MRR/ARR）| 12 条 |
| `monthly_customer_metrics` | 月度客户指标 | 12 条 |
| `monthly_operational_metrics` | 月度运营指标 | 12 条 |
| `acquisition_channels` | 获客渠道数据 | ~72 条 |
| `product_usage` | 产品功能使用统计 | ~60 条 |
| `support_metrics` | 客服/支持指标 | 12 条 |

### 关键数据特征
- **MRR**: 从 $62,400 增长到 $318,150（增长约 5 倍）
- **总客户数**: 847 家
- **月流失率**: 从 2.2% 改善至 0.6%
- **LTV/CAC 比率**: 从 10 提升至 51.7
- **NPS 分数**: 56.8

### 存储服务
- **PostgreSQL**: 用户 saasuser，数据库 saas_reports，localhost:5432

## 使用指南

### 1. 配置 MiniMax API Key
点击左侧「API Key 配置」或右上角「配置」按钮，输入：
- **API Key**: 从 [platform.minimax.io](https://platform.minimax.io) 申请
- **Base URL**: `https://api.minimax.io/v1`（国内用 `https://api.minimax.chat/v1`）

### 2. 生成报表
在输入框描述需要的报表，例如：
- "生成过去12个月MRR增长趋势报表，包含新增、扩展、流失MRR对比"
- "分析各获客渠道效果，对比花费和ROI"
- "制作SaaS单位经济学报表，包含LTV/CAC和回收期"

或直接点击快捷示例按钮。按 **Ctrl+Enter** 快速生成。

### 3. 查看总览
切换到「数据总览」标签查看全部核心指标。

## 技术栈
- **后端**: Hono + Node.js + TypeScript
- **数据库**: PostgreSQL (pg)
- **AI**: MiniMax API（via OpenAI SDK 兼容层）
- **前端**: 纯 HTML/CSS/JS + Chart.js + TailwindCSS CDN
- **进程管理**: PM2

## 部署状态
- **平台**: 本地 Node.js 服务
- **状态**: ✅ 运行中 (PM2: datalens)
- **端口**: 3000
- **最后更新**: 2026-03-03
