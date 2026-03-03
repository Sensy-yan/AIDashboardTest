import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

// ——————————————————————————————————————————
// MiniMax API 配置
// base_url: https://api.minimax.io/v1
// model: MiniMax-M2.5
// 兼容 OpenAI SDK
// ——————————————————————————————————————————
export let runtimeConfig: { apiKey?: string; baseURL?: string } = {};

export function setRuntimeConfig(cfg: { apiKey: string; baseURL: string }) {
  runtimeConfig = cfg;
  console.log('[AI] Runtime config updated, key:', cfg.apiKey.substring(0, 8) + '...');
}

/** 每次调用都重新构造 client，确保使用最新 key */
function getAIClient(): OpenAI {
  // 1. 优先使用运行时配置（用户通过前端 /api/config 设置）
  if (runtimeConfig.apiKey && runtimeConfig.baseURL) {
    return new OpenAI({
      apiKey: runtimeConfig.apiKey,
      baseURL: runtimeConfig.baseURL,
    });
  }
  // 2. 回退到 MINIMAX_API_KEY 环境变量（不使用 OPENAI_API_KEY，避免误用）
  const apiKey  = process.env.MINIMAX_API_KEY || '';
  const baseURL = process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/v1';
  return new OpenAI({ apiKey, baseURL });
}

function getModel(): string {
  return runtimeConfig.apiKey
    ? (process.env.AI_MODEL || 'MiniMax-M2.5')
    : (process.env.AI_MODEL || 'MiniMax-M2.5');
}

// ——————————————————————————————————————————
// 类型定义
// ——————————————————————————————————————————
export interface ReportSpec {
  title: string;
  description: string;
  charts: ChartSpec[];
  summary_query?: string;
  kpis?: KPISpec[];
}

export interface ChartSpec {
  id: string;
  type: 'line' | 'bar' | 'pie' | 'area' | 'combo' | 'scatter' | 'table';
  title: string;
  sql: string;
  x_field: string;
  y_fields: string[];
  color_scheme?: string;
  description?: string;
}

export interface KPISpec {
  id: string;
  label: string;
  sql: string;
  format: 'currency' | 'percentage' | 'number' | 'ratio';
  trend_sql?: string;
  icon?: string;
  color?: string;
}

// ——————————————————————————————————————————
// 数据库上下文（提供给 AI 参考）
// ——————————————————————————————————————————
const DB_CONTEXT = `
你是一个专业的SaaS财务数据分析师。你有权访问以下PostgreSQL数据库表，包含过去12个月（2024年3月至2025年2月）的SaaS公司经营数据：

## 数据库表结构

### plans（套餐/产品）
- id, name(套餐名称), tier(starter/professional/enterprise), monthly_price(月价格), annual_price(年价格), max_users, features(JSON)

### customers（客户）
- id, company_name, industry(行业), country, city, plan_id(关联plans), status(active/churned/paused)
- acquisition_channel(organic/paid_ads/referral/social/partner/email), mrr(月经常性收入), arr(年经常性收入)
- employee_count, created_at, churned_at, converted_at

### monthly_revenue（月度收入）
- month_year(月份，日期格式), new_mrr(新增MRR), expansion_mrr(扩展MRR)
- contraction_mrr(收缩MRR，负值), churned_mrr(流失MRR，负值), reactivation_mrr(重激活MRR)
- net_new_mrr(净新增MRR), total_mrr(总MRR), total_arr(总ARR)

### monthly_customer_metrics（月度客户指标）
- month_year, total_customers(总客户数), new_customers(新增客户)
- churned_customers(流失客户), active_trials(活跃试用), trial_conversion_rate(试用转化率%)
- net_customer_growth(净增长), churn_rate(月流失率%)

### monthly_operational_metrics（月度运营指标）
- month_year, cac(客户获取成本$), ltv(客户生命周期价值$), ltv_cac_ratio(LTV/CAC比率)
- payback_period_months(回收期月数), sales_marketing_spend(销售营销支出), rd_spend(研发支出)
- ga_spend(管理支出), cogs(销售成本), total_opex(总运营支出)
- gross_revenue(毛收入), gross_margin(毛利率%), ebitda(EBITDA), ebitda_margin(EBITDA利润率%)
- dau(日活跃用户), mau(月活跃用户), dau_mau_ratio(DAU/MAU%), nps_score(净推荐值)

### acquisition_channels（获客渠道）
- month_year, channel(渠道名), new_leads(新线索), qualified_leads(合格线索)
- new_customers(新客户), spend(花费), revenue_generated(产生收入), conversion_rate(转化率%), cac(获客成本)

### product_usage（产品使用）
- month_year, feature_name(功能名), total_usage_count(使用次数), unique_users(独立用户)
- avg_session_duration_minutes(平均会话时长), adoption_rate(采用率%)

### support_metrics（支持指标）
- month_year, total_tickets(工单总数), resolved_tickets(已解决), avg_resolution_hours(平均解决时长)
- first_response_hours(首次响应时长), csat_score(客户满意度), tickets_per_customer(每客户工单数)

## 数据说明
- 数据覆盖2024年3月至2025年2月，共12个月
- 公司呈现健康增长，MRR从62,400增长到318,150（增长约5倍）
- 月流失率持续改善，从2.2%降至0.6%
- LTV/CAC比率从10提升到51.7（极为健康）
`;

// ——————————————————————————————————————————
// 生成报表规格
// ——————————————————————————————————————————
export async function generateReportSpec(userRequest: string): Promise<ReportSpec> {
  const prompt = `${DB_CONTEXT}

## 用户需求
用户要求生成以下报表：${userRequest}

## 任务要求
请根据用户需求，设计一个详细的报表规格，返回JSON格式。

每个图表的SQL必须是有效的PostgreSQL语句，并且：
1. 针对提及的时间范围，默认使用所有可用数据(2024-03至2025-02)
2. SELECT字段名要用英文，但可以用AS添加中文别名
3. 对于折线图/面积图，第一个字段必须是时间字段，格式化为 TO_CHAR(month_year, 'YYYY-MM')
4. 对于饼图，使用两列：标签列和值列
5. 金额单位统一为美元($)
6. 对于KPI卡片，SQL必须返回单个数值
7. 每个x_field必须与sql查询中的实际列名精确匹配（区分大小写）

返回格式（严格JSON，不要markdown代码块，不要任何额外文字）：
{
  "title": "报表标题",
  "description": "报表描述",
  "kpis": [
    {
      "id": "kpi_1",
      "label": "KPI名称",
      "sql": "SELECT value FROM table ...",
      "format": "currency|percentage|number|ratio",
      "icon": "fas fa-chart-line",
      "color": "blue|green|purple|orange|red|teal"
    }
  ],
  "charts": [
    {
      "id": "chart_1",
      "type": "line|bar|pie|area|combo|table",
      "title": "图表标题",
      "sql": "SELECT x_col, y_col FROM table ORDER BY x_col",
      "x_field": "x_col",
      "y_fields": ["y_col"],
      "description": "图表说明"
    }
  ]
}`;

  const client = getAIClient();
  const model  = getModel();

  console.log(`[AI] Using model: ${model}, calling generateReportSpec...`);

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: '你是专业的SaaS数据分析师，专门设计数据可视化报表。只返回有效的JSON，不要任何额外文字，不要markdown代码块，不要思考过程，直接输出JSON对象。' },
      { role: 'user',   content: prompt }
    ],
    temperature: 0.2,
    max_tokens: 4000,
  });

  const content = response.choices[0].message.content || '{}';
  // 清理：1) 去掉 <think>...</think> 思考标签（MiniMax M2.5特有）
  //        2) 去掉 markdown 代码块
  let cleaned = content
    .replace(/<think>[\s\S]*?<\/think>/gi, '')   // 移除 think 块
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  // 如果清理后为空或非JSON开头，尝试提取第一个 { ... } 块
  if (!cleaned.startsWith('{')) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) cleaned = match[0];
  }

  try {
    return JSON.parse(cleaned) as ReportSpec;
  } catch (e) {
    console.error('[AI] JSON parse error, cleaned content:', cleaned.substring(0, 800));
    throw new Error('AI 返回格式无效，请重试');
  }
}

// ——————————————————————————————————————————
// 生成业务洞察
// ——————————————————————————————————————————
export async function generateInsights(reportTitle: string, data: Record<string, any[]>): Promise<string> {
  const dataSummary = Object.entries(data)
    .map(([key, rows]) => `${key}: ${JSON.stringify(rows.slice(0, 5))}`)
    .join('\n');

  const client = getAIClient();
  const model  = getModel();

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: '你是专业的SaaS财务分析师，请基于数据提供简洁的中文业务洞察，3-5条要点，每条不超过60字。直接列出要点，不要序号前缀，每条独占一行。' },
      { role: 'user',   content: `报表：${reportTitle}\n数据摘要：\n${dataSummary}\n\n请提供业务洞察（3-5条）：` }
    ],
    temperature: 0.7,
    max_tokens: 600,
  });

  return (response.choices[0].message.content || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')  // 过滤 MiniMax 思考标签
    .trim();
}
