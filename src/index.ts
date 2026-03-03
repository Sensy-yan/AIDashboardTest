import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { generateReportSpec, generateInsights, setRuntimeConfig, runtimeConfig } from './ai.js';
import { executeReportSpec } from './report.js';
import { query } from './db.js';
import dotenv from 'dotenv';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const app = new Hono();

app.use('*', logger());
app.use('/api/*', cors());

// =============================================
// API Routes
// =============================================

// Health check
app.get('/api/health', async (c) => {
  try {
    const result = await query('SELECT 1');
    const hasKey = !!(runtimeConfig.apiKey || process.env.MINIMAX_API_KEY);
    return c.json({
      status: 'ok',
      db: 'connected',
      ai: hasKey ? 'configured' : 'no_key',
      time: new Date().toISOString()
    });
  } catch (e: any) {
    return c.json({ status: 'error', db: e.message }, 500);
  }
});

// Get database overview metrics
app.get('/api/overview', async (c) => {
  try {
    const [revenue, customers, metrics] = await Promise.all([
      query('SELECT total_mrr, total_arr, net_new_mrr FROM monthly_revenue ORDER BY month_year DESC LIMIT 1'),
      query('SELECT total_customers, churn_rate FROM monthly_customer_metrics ORDER BY month_year DESC LIMIT 1'),
      query('SELECT ltv_cac_ratio, nps_score, gross_margin, ebitda_margin FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1'),
    ]);

    return c.json({
      latest_mrr:    revenue.rows[0]?.total_mrr,
      latest_arr:    revenue.rows[0]?.total_arr,
      net_new_mrr:   revenue.rows[0]?.net_new_mrr,
      total_customers: customers.rows[0]?.total_customers,
      churn_rate:    customers.rows[0]?.churn_rate,
      ltv_cac:       metrics.rows[0]?.ltv_cac_ratio,
      nps:           metrics.rows[0]?.nps_score,
      gross_margin:  metrics.rows[0]?.gross_margin,
      ebitda_margin: metrics.rows[0]?.ebitda_margin,
    });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Configure AI API key at runtime
app.post('/api/config', async (c) => {
  try {
    const { apiKey, baseURL } = await c.req.json();
    if (!apiKey) {
      return c.json({ error: '请提供 API Key' }, 400);
    }
    const url = baseURL || 'https://api.minimax.io/v1';
    setRuntimeConfig({ apiKey, baseURL: url });
    return c.json({ success: true, message: 'API Key 已更新', baseURL: url });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Get current AI config status
app.get('/api/config', (c) => {
  const hasRuntime = !!(runtimeConfig.apiKey);
  const hasEnv     = !!(process.env.MINIMAX_API_KEY);
  return c.json({
    configured: hasRuntime || hasEnv,
    source: hasRuntime ? 'runtime' : (hasEnv ? 'env' : 'none'),
    baseURL: runtimeConfig.baseURL || process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/v1',
  });
});

// Generate report from natural language
app.post('/api/generate-report', async (c) => {
  try {
    const body = await c.req.json();
    const request: string = body.request;

    if (!request || typeof request !== 'string' || request.trim().length < 3) {
      return c.json({ error: '请提供有效的报表需求描述（至少3个字）' }, 400);
    }

    // Check if API key is configured
    const hasKey = !!(runtimeConfig.apiKey || process.env.MINIMAX_API_KEY);
    if (!hasKey) {
      return c.json({ error: '请先在设置中配置 MiniMax API Key' }, 401);
    }

    console.log('[API] Generating report for:', request.substring(0, 100));

    // 1. AI generates report specification
    const spec = await generateReportSpec(request.trim());
    console.log('[API] Spec generated:', spec.title, 'charts:', spec.charts?.length, 'kpis:', spec.kpis?.length);

    // 2. Execute SQL queries
    const reportData = await executeReportSpec(spec);
    console.log('[API] Data fetched, errors:', Object.keys(reportData.errors).length);

    // 3. Generate insights (non-blocking)
    let insights = '';
    try {
      insights = await generateInsights(spec.title, reportData.chart_data);
    } catch (e) {
      console.warn('[API] Insights generation failed:', e);
    }

    return c.json({
      success: true,
      report: {
        ...reportData,
        insights,
        generated_at: new Date().toISOString()
      }
    });
  } catch (e: any) {
    console.error('[API] Generate report error:', e.message);
    return c.json({ error: e.message || '报表生成失败，请重试' }, 500);
  }
});

// Get predefined example prompts
app.get('/api/examples', (c) => {
  return c.json({
    examples: [
      {
        id: 'mrr_growth',
        title: '📈 MRR 增长趋势',
        prompt: '生成一份过去12个月的MRR增长趋势报表，包含新增MRR、扩展MRR、流失MRR的对比柱状图，以及总MRR折线趋势图和关键MRR指标'
      },
      {
        id: 'customer_health',
        title: '👥 客户健康度分析',
        prompt: '分析过去12个月的客户增长和留存情况，包含客户总数趋势、月流失率变化、新增vs流失客户对比，以及关键客户KPI指标'
      },
      {
        id: 'unit_economics',
        title: '💰 单位经济学分析',
        prompt: '生成SaaS单位经济学报表，包含LTV/CAC比率趋势、客户回收期变化、各渠道CAC对比，以及整体盈利能力分析'
      },
      {
        id: 'revenue_breakdown',
        title: '🔍 收入结构分析',
        prompt: '制作收入结构深度分析报表，包含ARR增长趋势、毛利率变化折线图、EBITDA趋势，以及收入关键指标卡片'
      },
      {
        id: 'channel_performance',
        title: '📊 渠道效果对比',
        prompt: '分析各获客渠道的效果，包含各渠道累计新客户数量柱状图、各渠道花费vs收入对比、各渠道转化率对比，以及渠道效率指标'
      },
      {
        id: 'product_engagement',
        title: '🚀 产品使用与参与度',
        prompt: '生成产品使用分析报表，包含DAU/MAU比率趋势折线图、各功能采用率排名柱状图、NPS趋势，以及用户参与度关键指标'
      },
      {
        id: 'financial_summary',
        title: '📋 年度财务摘要',
        prompt: '制作完整的年度财务摘要报表，包含总收入与总支出对比、利润率趋势、各项费用占比，以及全年关键财务指标汇总'
      }
    ]
  });
});

// =============================================
// Frontend Static Files
// =============================================
app.get('/', (c) => {
  const htmlPath = join(__dirname, '..', 'public', 'index.html');
  if (!existsSync(htmlPath)) {
    return c.text('Frontend not found. Please ensure public/index.html exists.', 404);
  }
  const html = readFileSync(htmlPath, 'utf-8');
  return c.html(html);
});

// Catch-all for SPA
app.get('/*', (c) => {
  const path = c.req.path;
  if (path.startsWith('/api/')) {
    return c.json({ error: 'API endpoint not found' }, 404);
  }
  const htmlPath = join(__dirname, '..', 'public', 'index.html');
  if (!existsSync(htmlPath)) {
    return c.text('Not found', 404);
  }
  const html = readFileSync(htmlPath, 'utf-8');
  return c.html(html);
});

// =============================================
// Start Server
// =============================================
const port = parseInt(process.env.PORT || '3000', 10);

serve({
  fetch: app.fetch,
  port,
}, (info) => {
  console.log(`\n🚀 DataLens SaaS 报表系统启动成功`);
  console.log(`📊 地址: http://localhost:${info.port}`);
  console.log(`🔗 API:  http://localhost:${info.port}/api/health\n`);
});

export default app;
