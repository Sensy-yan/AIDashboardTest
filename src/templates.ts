import { ReportSpec } from './ai.js';

export const REPORT_TEMPLATES: Record<string, ReportSpec> = {
  mrr_growth: {
    title: 'MRR 增长趋势分析报表',
    description: '过去12个月月度经常性收入 (MRR) 全面分析，包含收入构成、增长动因及趋势预测',
    kpis: [
      {
        id: 'kpi_latest_mrr',
        label: '最新 MRR',
        sql: "SELECT total_mrr FROM monthly_revenue ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-dollar-sign',
        color: 'purple'
      },
      {
        id: 'kpi_latest_arr',
        label: '年经常性收入 (ARR)',
        sql: "SELECT total_arr FROM monthly_revenue ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-chart-line',
        color: 'blue'
      },
      {
        id: 'kpi_net_mrr',
        label: '净新增 MRR',
        sql: "SELECT net_new_mrr FROM monthly_revenue ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-arrow-up',
        color: 'green'
      },
      {
        id: 'kpi_mrr_growth',
        label: 'MRR 增长率 (月环比)',
        sql: `SELECT ROUND(((curr.total_mrr - prev.total_mrr) / prev.total_mrr * 100)::numeric, 1) as growth
              FROM monthly_revenue curr, monthly_revenue prev
              WHERE curr.month_year = (SELECT MAX(month_year) FROM monthly_revenue)
              AND prev.month_year = (SELECT month_year FROM monthly_revenue ORDER BY month_year DESC LIMIT 1 OFFSET 1)`,
        format: 'percentage',
        icon: 'fas fa-percentage',
        color: 'orange'
      }
    ],
    charts: [
      {
        id: 'total_mrr_trend',
        type: 'area',
        title: 'MRR 增长趋势 (12个月)',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, total_mrr as MRR总额, total_arr/12 as 月均ARR
              FROM monthly_revenue ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['MRR总额', '月均ARR'],
        description: '展示MRR和月均ARR的12个月增长轨迹'
      },
      {
        id: 'mrr_waterfall',
        type: 'bar',
        title: 'MRR 构成瀑布分析',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份,
              new_mrr as 新增MRR, expansion_mrr as 扩展MRR,
              ABS(churned_mrr) as 流失MRR, net_new_mrr as 净新增MRR
              FROM monthly_revenue ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['新增MRR', '扩展MRR', '流失MRR'],
        description: '每月MRR变动来源：新增、扩展升级、客户流失'
      },
      {
        id: 'net_mrr_growth',
        type: 'line',
        title: '净新增 MRR 趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, net_new_mrr as 净新增MRR
              FROM monthly_revenue ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['净新增MRR'],
        description: '净新增MRR = 新增 + 扩展 - 流失 + 重激活'
      },
      {
        id: 'mrr_growth_rate',
        type: 'bar',
        title: 'MRR 月环比增长率',
        sql: `SELECT TO_CHAR(curr.month_year, 'YYYY-MM') as 月份,
              ROUND(((curr.total_mrr - prev.total_mrr) / prev.total_mrr * 100)::numeric, 1) as 月增长率
              FROM monthly_revenue curr
              LEFT JOIN monthly_revenue prev ON prev.month_year = curr.month_year - INTERVAL '1 month'
              WHERE prev.total_mrr IS NOT NULL
              ORDER BY curr.month_year`,
        x_field: '月份',
        y_fields: ['月增长率'],
        description: '月环比增长率 (%)'
      }
    ]
  },

  customer_health: {
    title: '客户健康度分析报表',
    description: '深度分析过去12个月客户增长、留存与流失情况，识别客户健康度趋势',
    kpis: [
      {
        id: 'kpi_total_customers',
        label: '活跃客户总数',
        sql: "SELECT total_customers FROM monthly_customer_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'number',
        icon: 'fas fa-users',
        color: 'blue'
      },
      {
        id: 'kpi_churn_rate',
        label: '月流失率',
        sql: "SELECT churn_rate FROM monthly_customer_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'percentage',
        icon: 'fas fa-user-minus',
        color: 'red'
      },
      {
        id: 'kpi_conversion_rate',
        label: '试用转化率',
        sql: "SELECT trial_conversion_rate FROM monthly_customer_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'percentage',
        icon: 'fas fa-exchange-alt',
        color: 'green'
      },
      {
        id: 'kpi_net_growth',
        label: '净客户增长 (本月)',
        sql: "SELECT net_customer_growth FROM monthly_customer_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'number',
        icon: 'fas fa-user-plus',
        color: 'purple'
      }
    ],
    charts: [
      {
        id: 'customer_growth_trend',
        type: 'area',
        title: '客户总数增长趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, total_customers as 客户总数, new_customers as 新增客户
              FROM monthly_customer_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['客户总数', '新增客户'],
        description: '月度客户积累和新增对比'
      },
      {
        id: 'churn_rate_trend',
        type: 'line',
        title: '月流失率改善趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, churn_rate as 月流失率
              FROM monthly_customer_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['月流失率'],
        description: '月流失率持续改善趋势 (越低越好)'
      },
      {
        id: 'new_vs_churned',
        type: 'bar',
        title: '新增 vs 流失客户对比',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, new_customers as 新增客户, churned_customers as 流失客户
              FROM monthly_customer_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['新增客户', '流失客户'],
        description: '每月客户获取与流失对比'
      },
      {
        id: 'conversion_trend',
        type: 'line',
        title: '试用转化率趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, trial_conversion_rate as 转化率
              FROM monthly_customer_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['转化率'],
        description: '免费试用转为付费客户的比率'
      }
    ]
  },

  unit_economics: {
    title: 'SaaS 单位经济学分析报表',
    description: '深度分析客户获取成本 (CAC)、生命周期价值 (LTV)、回收期等核心单位经济指标',
    kpis: [
      {
        id: 'kpi_ltv_cac',
        label: 'LTV/CAC 比率',
        sql: "SELECT ltv_cac_ratio FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'ratio',
        icon: 'fas fa-balance-scale',
        color: 'purple'
      },
      {
        id: 'kpi_cac',
        label: '客户获取成本 (CAC)',
        sql: "SELECT cac FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-shopping-cart',
        color: 'orange'
      },
      {
        id: 'kpi_ltv',
        label: '客户生命周期价值 (LTV)',
        sql: "SELECT ltv FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-gem',
        color: 'blue'
      },
      {
        id: 'kpi_payback',
        label: '投资回收期',
        sql: "SELECT payback_period_months FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'number',
        icon: 'fas fa-clock',
        color: 'green'
      }
    ],
    charts: [
      {
        id: 'ltv_cac_ratio',
        type: 'line',
        title: 'LTV/CAC 比率趋势 (目标 > 3x)',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, ltv_cac_ratio as LTV_CAC比率
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['LTV_CAC比率'],
        description: 'LTV/CAC > 3x 为健康，> 10x 为极优'
      },
      {
        id: 'cac_trend',
        type: 'bar',
        title: 'CAC 逐月降低趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, cac as 获客成本, ltv as 生命周期价值
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['获客成本', '生命周期价值'],
        description: 'CAC 持续下降，LTV 持续上升，健康增长信号'
      },
      {
        id: 'payback_period',
        type: 'line',
        title: '投资回收期改善趋势 (月)',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, payback_period_months as 回收期_月
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['回收期_月'],
        description: '从客户获取到回收CAC所需月数 (越少越好)'
      },
      {
        id: 'sm_spend_efficiency',
        type: 'bar',
        title: '销售营销支出 vs 新增MRR',
        sql: `SELECT TO_CHAR(om.month_year, 'YYYY-MM') as 月份,
              om.sales_marketing_spend as 销售营销支出,
              mr.new_mrr as 新增MRR
              FROM monthly_operational_metrics om
              JOIN monthly_revenue mr ON om.month_year = mr.month_year
              ORDER BY om.month_year`,
        x_field: '月份',
        y_fields: ['销售营销支出', '新增MRR'],
        description: '销售营销投入与新增收入效率比较'
      }
    ]
  },

  revenue_breakdown: {
    title: '收入结构深度分析报表',
    description: '分析收入构成、套餐分布、毛利率和盈利能力，洞察公司财务健康状况',
    kpis: [
      {
        id: 'kpi_gross_margin',
        label: '毛利率',
        sql: "SELECT gross_margin FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'percentage',
        icon: 'fas fa-percent',
        color: 'green'
      },
      {
        id: 'kpi_ebitda',
        label: 'EBITDA',
        sql: "SELECT ebitda FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-chart-bar',
        color: 'purple'
      },
      {
        id: 'kpi_ebitda_margin',
        label: 'EBITDA 利润率',
        sql: "SELECT ebitda_margin FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'percentage',
        icon: 'fas fa-tachometer-alt',
        color: 'blue'
      },
      {
        id: 'kpi_total_opex',
        label: '总运营支出',
        sql: "SELECT total_opex FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'currency',
        icon: 'fas fa-wallet',
        color: 'orange'
      }
    ],
    charts: [
      {
        id: 'plan_distribution',
        type: 'pie',
        title: '客户套餐分布 (当前)',
        sql: `SELECT p.name as 套餐名称, COUNT(c.id) as 客户数量
              FROM customers c JOIN plans p ON c.plan_id = p.id
              WHERE c.status = 'active'
              GROUP BY p.name ORDER BY 客户数量 DESC`,
        x_field: '套餐名称',
        y_fields: ['客户数量'],
        description: '各套餐级别客户分布'
      },
      {
        id: 'revenue_profit_trend',
        type: 'line',
        title: '毛利率与EBITDA利润率趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, gross_margin as 毛利率, ebitda_margin as EBITDA利润率
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['毛利率', 'EBITDA利润率'],
        description: '利润率改善趋势 - 规模效益体现'
      },
      {
        id: 'cost_structure',
        type: 'bar',
        title: '成本结构分解 (月度)',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份,
              sales_marketing_spend as 销售营销, rd_spend as 研发,
              ga_spend as 管理费用, cogs as 销售成本
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['销售营销', '研发', '管理费用', '销售成本'],
        description: '各成本类别月度分解'
      },
      {
        id: 'ebitda_growth',
        type: 'area',
        title: 'EBITDA 增长趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, ebitda as EBITDA, gross_revenue as 毛收入
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['毛收入', 'EBITDA'],
        description: 'EBITDA 从负转正的盈利历程'
      }
    ]
  },

  channel_performance: {
    title: '获客渠道效果对比分析',
    description: '比较各渠道的转化效率、花费效益 (ROI) 和客户获取成本，优化营销投入',
    kpis: [
      {
        id: 'kpi_best_channel',
        label: '最高转化率渠道',
        sql: `SELECT channel as 最佳渠道 FROM acquisition_channels
              WHERE month_year = (SELECT MAX(month_year) FROM acquisition_channels)
              AND conversion_rate = (SELECT MAX(conversion_rate) FROM acquisition_channels WHERE month_year = (SELECT MAX(month_year) FROM acquisition_channels))
              LIMIT 1`,
        format: 'number',
        icon: 'fas fa-trophy',
        color: 'purple'
      },
      {
        id: 'kpi_total_leads',
        label: '总线索数 (最新月)',
        sql: `SELECT SUM(new_leads) FROM acquisition_channels WHERE month_year = (SELECT MAX(month_year) FROM acquisition_channels)`,
        format: 'number',
        icon: 'fas fa-funnel-dollar',
        color: 'blue'
      },
      {
        id: 'kpi_total_spend',
        label: '渠道总花费 (最新月)',
        sql: `SELECT SUM(spend) FROM acquisition_channels WHERE month_year = (SELECT MAX(month_year) FROM acquisition_channels)`,
        format: 'currency',
        icon: 'fas fa-money-bill',
        color: 'orange'
      },
      {
        id: 'kpi_total_revenue_from_channels',
        label: '渠道带来总收入',
        sql: `SELECT SUM(revenue_generated) FROM acquisition_channels WHERE month_year = (SELECT MAX(month_year) FROM acquisition_channels)`,
        format: 'currency',
        icon: 'fas fa-coins',
        color: 'green'
      }
    ],
    charts: [
      {
        id: 'channel_customers',
        type: 'bar',
        title: '各渠道新增客户数量 (各季度)',
        sql: `SELECT channel as 渠道, SUM(new_customers) as 新增客户
              FROM acquisition_channels
              GROUP BY channel ORDER BY 新增客户 DESC`,
        x_field: '渠道',
        y_fields: ['新增客户'],
        description: '各获客渠道累计带来的新客户数'
      },
      {
        id: 'channel_roi',
        type: 'bar',
        title: '渠道 ROI 对比 (花费 vs 收入)',
        sql: `SELECT channel as 渠道, SUM(spend) as 总花费, SUM(revenue_generated) as 总收入
              FROM acquisition_channels GROUP BY channel ORDER BY 总收入 DESC`,
        x_field: '渠道',
        y_fields: ['总花费', '总收入'],
        description: '各渠道投入产出比较'
      },
      {
        id: 'channel_conversion_rate',
        type: 'bar',
        title: '各渠道平均转化率',
        sql: `SELECT channel as 渠道, ROUND(AVG(conversion_rate)::numeric, 2) as 平均转化率
              FROM acquisition_channels WHERE conversion_rate > 0
              GROUP BY channel ORDER BY 平均转化率 DESC`,
        x_field: '渠道',
        y_fields: ['平均转化率'],
        description: '线索到付费客户的转化效率'
      },
      {
        id: 'channel_cac_compare',
        type: 'bar',
        title: '付费渠道 CAC 对比',
        sql: `SELECT channel as 渠道, ROUND(AVG(cac)::numeric, 0) as 平均获客成本
              FROM acquisition_channels WHERE spend > 0 AND new_customers > 0
              GROUP BY channel ORDER BY 平均获客成本 ASC`,
        x_field: '渠道',
        y_fields: ['平均获客成本'],
        description: '付费渠道每获取一位客户的成本 (越低越好)'
      }
    ]
  },

  product_engagement: {
    title: '产品使用与用户参与度分析',
    description: '分析功能采用率、活跃用户趋势、DAU/MAU 比率和 NPS 等产品健康指标',
    kpis: [
      {
        id: 'kpi_mau',
        label: '月活跃用户 (MAU)',
        sql: "SELECT mau FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'number',
        icon: 'fas fa-users',
        color: 'blue'
      },
      {
        id: 'kpi_dau_mau',
        label: 'DAU/MAU 比率',
        sql: "SELECT dau_mau_ratio FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'percentage',
        icon: 'fas fa-chart-pie',
        color: 'purple'
      },
      {
        id: 'kpi_nps',
        label: '净推荐值 (NPS)',
        sql: "SELECT nps_score FROM monthly_operational_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'number',
        icon: 'fas fa-heart',
        color: 'green'
      },
      {
        id: 'kpi_csat',
        label: '客户满意度 (CSAT)',
        sql: "SELECT csat_score FROM support_metrics ORDER BY month_year DESC LIMIT 1",
        format: 'number',
        icon: 'fas fa-star',
        color: 'orange'
      }
    ],
    charts: [
      {
        id: 'dau_mau_trend',
        type: 'line',
        title: 'DAU & MAU 增长趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, dau as 日活跃用户, mau as 月活跃用户
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['日活跃用户', '月活跃用户'],
        description: '日活和月活用户数量变化'
      },
      {
        id: 'feature_adoption',
        type: 'bar',
        title: '功能采用率排名 (最新月)',
        sql: `SELECT feature_name as 功能名称, adoption_rate as 采用率
              FROM product_usage
              WHERE month_year = (SELECT MAX(month_year) FROM product_usage)
              ORDER BY 采用率 DESC`,
        x_field: '功能名称',
        y_fields: ['采用率'],
        description: '各功能被客户使用的比例 (%)'
      },
      {
        id: 'nps_trend',
        type: 'line',
        title: 'NPS 净推荐值趋势',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份, nps_score as NPS得分
              FROM monthly_operational_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['NPS得分'],
        description: 'NPS > 50 为优秀，> 70 为世界级'
      },
      {
        id: 'support_efficiency',
        type: 'line',
        title: '客服效率与满意度',
        sql: `SELECT TO_CHAR(month_year, 'YYYY-MM') as 月份,
              avg_resolution_hours as 平均解决时长,
              first_response_hours as 首次响应时长,
              csat_score * 20 as 客户满意度_pct
              FROM support_metrics ORDER BY month_year`,
        x_field: '月份',
        y_fields: ['平均解决时长', '首次响应时长'],
        description: '工单解决时长持续改善'
      }
    ]
  }
};

export function getTemplateByKeyword(request: string): ReportSpec | null {
  const lower = request.toLowerCase();
  
  if (lower.includes('mrr') || lower.includes('收入增长') || lower.includes('月经常')) {
    return REPORT_TEMPLATES.mrr_growth;
  }
  if (lower.includes('客户') && (lower.includes('流失') || lower.includes('留存') || lower.includes('健康'))) {
    return REPORT_TEMPLATES.customer_health;
  }
  if (lower.includes('ltv') || lower.includes('cac') || lower.includes('单位经济') || lower.includes('回收期')) {
    return REPORT_TEMPLATES.unit_economics;
  }
  if (lower.includes('收入结构') || lower.includes('毛利') || lower.includes('ebitda') || lower.includes('套餐')) {
    return REPORT_TEMPLATES.revenue_breakdown;
  }
  if (lower.includes('渠道') || lower.includes('获客') || lower.includes('roi')) {
    return REPORT_TEMPLATES.channel_performance;
  }
  if (lower.includes('产品') || lower.includes('参与') || lower.includes('nps') || lower.includes('功能') || lower.includes('活跃')) {
    return REPORT_TEMPLATES.product_engagement;
  }
  
  // Default: return MRR growth for generic requests
  return null;
}
