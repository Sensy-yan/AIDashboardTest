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
        // MiniMax API 配置（已验证可用：base URL 为 api.minimax.chat）
        MINIMAX_API_KEY: 'sk-api-tYU5GPS4zDKSu8pXNIAlO1C-Yy0FtqIQ0xI3suRpxml85ayC5VLgylvkFE0hJWVdKkzrgHF9B9z2W4NGGWFOqJt8Sh7Ip7F9lMu2yy3fXJD03vHR_b3epAQ',
        MINIMAX_BASE_URL: 'https://api.minimax.chat/v1',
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
