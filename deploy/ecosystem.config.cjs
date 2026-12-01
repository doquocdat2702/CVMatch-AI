// Cấu hình PM2 cho backend trên VPS.
// Chạy: pm2 startOrReload deploy/ecosystem.config.cjs --update-env (deploy.sh đã gọi sẵn).
// Biến môi trường đọc từ backend/.env (dotenv trong src/config/env.js), file này chỉ đặt NODE_ENV.
const path = require('path');

module.exports = {
  apps: [
    {
      name: 'cv-api',
      cwd: path.join(__dirname, '..', 'backend'),
      script: 'src/server.js',
      exec_mode: 'fork',
      instances: 1,
      env: {
        NODE_ENV: 'production',
      },
      // VPS 2GB RAM: tiến trình phình quá 500MB thì khởi động lại
      max_memory_restart: '500M',
      // Lỗi khởi động liên tục (vd sai .env) thì dừng sau 10 lần, không quay vòng mãi
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 3000,
      time: true,
    },
  ],
};
