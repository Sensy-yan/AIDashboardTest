-- =============================================
-- SaaS 公司财务数据库 Schema
-- =============================================

-- 产品/套餐表
CREATE TABLE IF NOT EXISTS plans (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    tier VARCHAR(20) NOT NULL, -- starter, professional, enterprise
    monthly_price DECIMAL(10,2) NOT NULL,
    annual_price DECIMAL(10,2) NOT NULL,
    max_users INTEGER,
    features JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 客户表
CREATE TABLE IF NOT EXISTS customers (
    id SERIAL PRIMARY KEY,
    company_name VARCHAR(200) NOT NULL,
    industry VARCHAR(100),
    country VARCHAR(100),
    city VARCHAR(100),
    plan_id INTEGER REFERENCES plans(id),
    status VARCHAR(20) DEFAULT 'active', -- active, churned, paused
    acquisition_channel VARCHAR(50), -- organic, paid_ads, referral, partner
    mrr DECIMAL(10,2), -- Monthly Recurring Revenue
    arr DECIMAL(10,2), -- Annual Recurring Revenue
    employee_count INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    churned_at TIMESTAMP,
    trial_started_at TIMESTAMP,
    converted_at TIMESTAMP
);

-- 月度收入汇总表
CREATE TABLE IF NOT EXISTS monthly_revenue (
    id SERIAL PRIMARY KEY,
    month_year DATE NOT NULL, -- First day of the month
    new_mrr DECIMAL(12,2) DEFAULT 0,        -- 新增 MRR
    expansion_mrr DECIMAL(12,2) DEFAULT 0,  -- 扩展 MRR (升级)
    contraction_mrr DECIMAL(12,2) DEFAULT 0,-- 收缩 MRR (降级)
    churned_mrr DECIMAL(12,2) DEFAULT 0,    -- 流失 MRR
    reactivation_mrr DECIMAL(12,2) DEFAULT 0, -- 重激活 MRR
    net_new_mrr DECIMAL(12,2) DEFAULT 0,    -- 净新增 MRR
    total_mrr DECIMAL(12,2) DEFAULT 0,      -- 总 MRR
    total_arr DECIMAL(12,2) DEFAULT 0,      -- 总 ARR
    created_at TIMESTAMP DEFAULT NOW()
);

-- 月度客户指标表
CREATE TABLE IF NOT EXISTS monthly_customer_metrics (
    id SERIAL PRIMARY KEY,
    month_year DATE NOT NULL,
    total_customers INTEGER DEFAULT 0,      -- 总客户数
    new_customers INTEGER DEFAULT 0,        -- 新增客户
    churned_customers INTEGER DEFAULT 0,    -- 流失客户
    active_trials INTEGER DEFAULT 0,        -- 活跃试用
    trial_conversion_rate DECIMAL(5,2),     -- 试用转化率 %
    net_customer_growth INTEGER DEFAULT 0,  -- 净客户增长
    churn_rate DECIMAL(5,2),               -- 月流失率 %
    created_at TIMESTAMP DEFAULT NOW()
);

-- 月度运营指标表
CREATE TABLE IF NOT EXISTS monthly_operational_metrics (
    id SERIAL PRIMARY KEY,
    month_year DATE NOT NULL,
    -- 增长指标
    cac DECIMAL(10,2),           -- 客户获取成本
    ltv DECIMAL(10,2),           -- 客户生命周期价值
    ltv_cac_ratio DECIMAL(5,2),  -- LTV/CAC 比率
    payback_period_months DECIMAL(5,1), -- 回收期(月)
    -- 运营成本
    sales_marketing_spend DECIMAL(12,2),
    rd_spend DECIMAL(12,2),
    ga_spend DECIMAL(12,2),       -- G&A (General & Administrative)
    cogs DECIMAL(12,2),           -- 销售成本
    total_opex DECIMAL(12,2),     -- 总运营支出
    -- 盈利指标
    gross_revenue DECIMAL(12,2),
    gross_margin DECIMAL(5,2),    -- 毛利率 %
    ebitda DECIMAL(12,2),
    ebitda_margin DECIMAL(5,2),   -- EBITDA 利润率 %
    -- 用户参与
    dau INTEGER,                  -- 日活跃用户
    mau INTEGER,                  -- 月活跃用户
    dau_mau_ratio DECIMAL(5,2),  -- DAU/MAU 比率 %
    nps_score DECIMAL(4,1),      -- 净推荐值
    created_at TIMESTAMP DEFAULT NOW()
);

-- 渠道获客数据表
CREATE TABLE IF NOT EXISTS acquisition_channels (
    id SERIAL PRIMARY KEY,
    month_year DATE NOT NULL,
    channel VARCHAR(50) NOT NULL,  -- organic_search, paid_ads, referral, social, partner, email
    new_leads INTEGER DEFAULT 0,
    qualified_leads INTEGER DEFAULT 0,
    new_customers INTEGER DEFAULT 0,
    spend DECIMAL(12,2) DEFAULT 0,
    revenue_generated DECIMAL(12,2) DEFAULT 0,
    conversion_rate DECIMAL(5,2),
    cac DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 产品使用数据表
CREATE TABLE IF NOT EXISTS product_usage (
    id SERIAL PRIMARY KEY,
    month_year DATE NOT NULL,
    feature_name VARCHAR(100) NOT NULL,
    total_usage_count BIGINT DEFAULT 0,
    unique_users INTEGER DEFAULT 0,
    avg_session_duration_minutes DECIMAL(6,2),
    adoption_rate DECIMAL(5,2), -- % of customers using this feature
    created_at TIMESTAMP DEFAULT NOW()
);

-- 支持票据指标表
CREATE TABLE IF NOT EXISTS support_metrics (
    id SERIAL PRIMARY KEY,
    month_year DATE NOT NULL,
    total_tickets INTEGER DEFAULT 0,
    resolved_tickets INTEGER DEFAULT 0,
    avg_resolution_hours DECIMAL(6,2),
    first_response_hours DECIMAL(5,2),
    csat_score DECIMAL(4,2),  -- Customer Satisfaction Score
    tickets_per_customer DECIMAL(5,3),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_monthly_revenue_month ON monthly_revenue(month_year);
CREATE INDEX IF NOT EXISTS idx_monthly_customer_metrics_month ON monthly_customer_metrics(month_year);
CREATE INDEX IF NOT EXISTS idx_monthly_operational_metrics_month ON monthly_operational_metrics(month_year);
CREATE INDEX IF NOT EXISTS idx_acquisition_channels_month ON acquisition_channels(month_year);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
CREATE INDEX IF NOT EXISTS idx_customers_plan ON customers(plan_id);
