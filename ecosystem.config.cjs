module.exports = {
  apps: [
    {
      name: 'datalens',
      script: 'node',
      args: '--import tsx/esm src/index.ts',
      cwd: '/home/user/webapp',
      env: {
        NODE_ENV: 'development',
        PORT: '3000',
        DATABASE_URL: 'postgresql://saasuser:saaspass123@localhost:5432/saas_reports',
        // MiniMax API 配置 (用户通过前端 /api/config 动态注入 key)
        MINIMAX_BASE_URL: 'https://api.minimax.io/v1',
        AI_MODEL: 'MiniMax-M2.5',
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      error_file: '/home/user/webapp/logs/error.log',
      out_file:   '/home/user/webapp/logs/out.log',
      merge_logs: true,
    }
  ]
}
