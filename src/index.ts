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

// ─────────────────────────────────────────────
// 工具：生成 URL 友好的 slug
// ─────────────────────────────────────────────
function makeSlug(title: string): string {
  const ts   = Date.now().toString(36);          // 时间戳保证唯一
  const safe = title
    .replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '-') // 中文+字母+数字保留
    .replace(/-+/g, '-')
    .substring(0, 40);
  return `${safe}-${ts}`;
}

// ─────────────────────────────────────────────
// 健康检查
// ─────────────────────────────────────────────
app.get('/api/health', async (c) => {
  try {
    await query('SELECT 1');
    const hasKey = !!(runtimeConfig.apiKey || process.env.MINIMAX_API_KEY);
    return c.json({ status: 'ok', db: 'connected', ai: hasKey ? 'configured' : 'no_key', time: new Date().toISOString() });
  } catch (e: any) {
    return c.json({ status: 'error', db: e.message }, 500);
  }
});

// ─────────────────────────────────────────────
// 数据总览
// ─────────────────────────────────────────────
app.get('/api/overview', async (c) => {
  try {
    const [revenue, customers, metrics] = await Promise.all([
      query('SELECT total_mrr, total_arr, net_new_mrr FROM monthly_revenue ORDER BY month_year DESC LIMIT 1'),
      query('SELECT total_customers, churn_rate FROM monthly_customer_metrics ORDER BY month_year DESC LIMIT 1'),
      query('SELECT ltv_cac_ratio, nps_score, gross_margin, ebitda_margin FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1'),
    ]);
    return c.json({
      latest_mrr:      revenue.rows[0]?.total_mrr,
      latest_arr:      revenue.rows[0]?.total_arr,
      net_new_mrr:     revenue.rows[0]?.net_new_mrr,
      total_customers: customers.rows[0]?.total_customers,
      churn_rate:      customers.rows[0]?.churn_rate,
      ltv_cac:         metrics.rows[0]?.ltv_cac_ratio,
      nps:             metrics.rows[0]?.nps_score,
      gross_margin:    metrics.rows[0]?.gross_margin,
      ebitda_margin:   metrics.rows[0]?.ebitda_margin,
    });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// ─────────────────────────────────────────────
// AI Key 配置
// ─────────────────────────────────────────────
app.post('/api/config', async (c) => {
  try {
    const { apiKey, baseURL } = await c.req.json();
    if (!apiKey) return c.json({ error: '请提供 API Key' }, 400);
    setRuntimeConfig({ apiKey, baseURL: baseURL || 'https://api.minimax.chat/v1' });
    return c.json({ success: true, message: 'API Key 已更新' });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

app.get('/api/config', (c) => {
  const hasRuntime = !!runtimeConfig.apiKey;
  const hasEnv     = !!process.env.MINIMAX_API_KEY;
  return c.json({
    configured: hasRuntime || hasEnv,
    source: hasRuntime ? 'runtime' : (hasEnv ? 'env' : 'none'),
    baseURL: runtimeConfig.baseURL || process.env.MINIMAX_BASE_URL || 'https://api.minimax.chat/v1',
  });
});

// ─────────────────────────────────────────────
// 生成报表（不保存）
// ─────────────────────────────────────────────
app.post('/api/generate-report', async (c) => {
  try {
    const { request } = await c.req.json();
    if (!request?.trim() || request.trim().length < 3)
      return c.json({ error: '请提供有效的报表需求描述' }, 400);

    const hasKey = !!(runtimeConfig.apiKey || process.env.MINIMAX_API_KEY);
    if (!hasKey) return c.json({ error: '请先配置 MiniMax API Key' }, 401);

    console.log('[API] generate-report:', request.substring(0, 80));
    const spec        = await generateReportSpec(request.trim());
    const reportData  = await executeReportSpec(spec);

    let insights = '';
    try { insights = await generateInsights(spec.title, reportData.chart_data); }
    catch (e) { console.warn('[API] insights failed:', e); }

    return c.json({ success: true, report: { ...reportData, insights, generated_at: new Date().toISOString() } });
  } catch (e: any) {
    console.error('[API] generate-report error:', e.message);
    return c.json({ error: e.message || '报表生成失败' }, 500);
  }
});

// ─────────────────────────────────────────────
// ★ 保存报表
//   POST /api/reports
//   body: { prompt, spec, insights }
// ─────────────────────────────────────────────
app.post('/api/reports', async (c) => {
  try {
    const { prompt, spec, insights } = await c.req.json();
    if (!spec?.title) return c.json({ error: '缺少报表规格' }, 400);

    const slug = makeSlug(spec.title);
    await query(
      `INSERT INTO saved_reports (slug, title, description, prompt, spec)
       VALUES ($1, $2, $3, $4, $5)`,
      [slug, spec.title, spec.description || '', prompt || '', JSON.stringify(spec)]
    );
    return c.json({ success: true, slug, url: `/r/${slug}` });
  } catch (e: any) {
    console.error('[API] save report error:', e.message);
    return c.json({ error: e.message }, 500);
  }
});

// ─────────────────────────────────────────────
// ★ 报表列表
//   GET /api/reports
// ─────────────────────────────────────────────
app.get('/api/reports', async (c) => {
  try {
    const result = await query(
      `SELECT id, slug, title, description, prompt, created_at, view_count
       FROM saved_reports ORDER BY created_at DESC LIMIT 50`
    );
    return c.json({ reports: result.rows });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// ─────────────────────────────────────────────
// ★ 实时加载报表（重新执行SQL拿最新数据）
//   GET /api/reports/:slug
// ─────────────────────────────────────────────
app.get('/api/reports/:slug', async (c) => {
  try {
    const { slug } = c.req.param();
    const result = await query(
      'SELECT * FROM saved_reports WHERE slug = $1', [slug]
    );
    if (!result.rows.length) return c.json({ error: '报表不存在' }, 404);

    const row  = result.rows[0];
    const spec = row.spec as any;

    // 实时重新执行所有 SQL，获取最新数据
    const { executeReportSpec } = await import('./report.js');
    const reportData = await executeReportSpec(spec);

    // 更新访问次数
    await query('UPDATE saved_reports SET view_count = view_count + 1, updated_at = NOW() WHERE slug = $1', [slug]);

    return c.json({
      success: true,
      meta: {
        id:          row.id,
        slug:        row.slug,
        title:       row.title,
        description: row.description,
        prompt:      row.prompt,
        created_at:  row.created_at,
        view_count:  row.view_count + 1,
      },
      report: {
        ...reportData,
        generated_at: new Date().toISOString(),  // 每次都是实时时间
      }
    });
  } catch (e: any) {
    console.error('[API] load report error:', e.message);
    return c.json({ error: e.message }, 500);
  }
});

// ─────────────────────────────────────────────
// ★ 删除报表
//   DELETE /api/reports/:slug
// ─────────────────────────────────────────────
app.delete('/api/reports/:slug', async (c) => {
  try {
    const { slug } = c.req.param();
    const result = await query('DELETE FROM saved_reports WHERE slug = $1 RETURNING id', [slug]);
    if (!result.rows.length) return c.json({ error: '报表不存在' }, 404);
    return c.json({ success: true });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// ─────────────────────────────────────────────
// 示例提示词
// ─────────────────────────────────────────────
app.get('/api/examples', (c) => c.json({
  examples: [
    { id: 'mrr_growth',         title: '📈 MRR 增长趋势',      prompt: '生成过去12个月的MRR增长趋势报表，包含新增MRR、扩展MRR、流失MRR对比柱状图，以及总MRR折线图和关键MRR指标' },
    { id: 'customer_health',    title: '👥 客户健康度分析',     prompt: '分析过去12个月的客户增长和留存情况，包含客户总数趋势、月流失率变化、新增vs流失客户对比，以及关键客户KPI指标' },
    { id: 'unit_economics',     title: '💰 单位经济学分析',     prompt: '生成SaaS单位经济学报表，包含LTV/CAC比率趋势、客户回收期变化、各渠道CAC对比，以及整体盈利能力分析' },
    { id: 'revenue_breakdown',  title: '🔍 收入结构分析',       prompt: '制作收入结构深度分析报表，包含ARR增长趋势、毛利率变化折线图、EBITDA趋势，以及收入关键指标卡片' },
    { id: 'channel_performance',title: '📊 渠道效果对比',       prompt: '分析各获客渠道的效果，包含各渠道累计新客户数量柱状图、各渠道花费vs收入对比、各渠道转化率对比，以及渠道效率指标' },
    { id: 'product_engagement', title: '🚀 产品使用与参与度',   prompt: '生成产品使用分析报表，包含DAU/MAU比率趋势折线图、各功能采用率排名柱状图、NPS趋势，以及用户参与度关键指标' },
    { id: 'financial_summary',  title: '📋 年度财务摘要',       prompt: '制作完整的年度财务摘要报表，包含总收入与总支出对比、利润率趋势、各项费用占比，以及全年关键财务指标汇总' },
  ]
}));

// ─────────────────────────────────────────────
// 前端路由
// ─────────────────────────────────────────────
const serveHTML = (c: any) => {
  const htmlPath = join(__dirname, '..', 'public', 'index.html');
  if (!existsSync(htmlPath)) return c.text('Frontend not found', 404);
  return c.html(readFileSync(htmlPath, 'utf-8'));
};

app.get('/',       serveHTML);
app.get('/r/:slug', serveHTML);   // 报表直链路由也走前端处理
app.get('/*', (c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
  return serveHTML(c);
});

// ─────────────────────────────────────────────
// 启动
// ─────────────────────────────────────────────
const port = parseInt(process.env.PORT || '3000', 10);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`\n🚀 DataLens 启动成功  http://localhost:${info.port}`);
  console.log(`📊 API健康检查: http://localhost:${info.port}/api/health\n`);
});

export default app;
