import { query } from './db.js';
import { ReportSpec, ChartSpec, KPISpec } from './ai.js';

export interface ReportData {
  spec: ReportSpec;
  kpi_results: Record<string, any>;
  chart_data: Record<string, any[]>;
  errors: Record<string, string>;
}

const ALLOWED_TABLES = [
  'plans', 'customers', 'monthly_revenue', 'monthly_customer_metrics',
  'monthly_operational_metrics', 'acquisition_channels', 'product_usage', 'support_metrics'
];

function isSafeSQL(sql: string): boolean {
  const upper = sql.toUpperCase().trim();
  // Only allow SELECT statements
  if (!upper.startsWith('SELECT') && !upper.startsWith('WITH')) return false;
  // Block dangerous operations
  const dangerous = ['DROP', 'DELETE', 'UPDATE', 'INSERT', 'TRUNCATE', 'ALTER', 'CREATE', 'EXEC', '--'];
  for (const keyword of dangerous) {
    if (upper.includes(keyword)) return false;
  }
  return true;
}

export async function executeReportSpec(spec: ReportSpec): Promise<ReportData> {
  const result: ReportData = {
    spec,
    kpi_results: {},
    chart_data: {},
    errors: {}
  };

  // Execute KPI queries
  if (spec.kpis) {
    for (const kpi of spec.kpis) {
      try {
        if (!isSafeSQL(kpi.sql)) {
          result.errors[kpi.id] = 'SQL 不安全，已拒绝执行';
          continue;
        }
        const res = await query(kpi.sql);
        if (res.rows.length > 0) {
          const firstRow = res.rows[0];
          const firstValue = Object.values(firstRow)[0];
          result.kpi_results[kpi.id] = {
            value: firstValue,
            raw: firstRow
          };
          
          // Trend query if available
          if (kpi.trend_sql && isSafeSQL(kpi.trend_sql)) {
            const trendRes = await query(kpi.trend_sql);
            if (trendRes.rows.length > 0) {
              result.kpi_results[kpi.id].trend = Object.values(trendRes.rows[0])[0];
            }
          }
        }
      } catch (err: any) {
        console.error(`[Report] KPI ${kpi.id} error:`, err.message);
        result.errors[kpi.id] = err.message;
      }
    }
  }

  // Execute chart queries
  for (const chart of spec.charts) {
    try {
      if (!isSafeSQL(chart.sql)) {
        result.errors[chart.id] = 'SQL 不安全，已拒绝执行';
        continue;
      }
      const res = await query(chart.sql);
      result.chart_data[chart.id] = res.rows;
    } catch (err: any) {
      console.error(`[Report] Chart ${chart.id} error:`, err.message);
      result.errors[chart.id] = err.message;
      result.chart_data[chart.id] = [];
    }
  }

  return result;
}

export function formatValue(value: any, format: string): string {
  if (value === null || value === undefined) return 'N/A';
  const num = parseFloat(String(value));
  
  switch (format) {
    case 'currency':
      if (num >= 1000000) return `$${(num / 1000000).toFixed(2)}M`;
      if (num >= 1000) return `$${(num / 1000).toFixed(1)}K`;
      return `$${num.toFixed(2)}`;
    case 'percentage':
      return `${num.toFixed(1)}%`;
    case 'ratio':
      return `${num.toFixed(1)}x`;
    case 'number':
      if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
      if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
      return num.toLocaleString();
    default:
      return String(value);
  }
}
