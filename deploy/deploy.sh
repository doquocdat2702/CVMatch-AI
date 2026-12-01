#!/usr/bin/env bash
# Cập nhật code trên VPS (không tương tác, chạy lại nhiều lần được):
#   ssh root@<ip> 'bash /var/www/cvmatching/deploy/deploy.sh'
# git pull -> backend npm ci -> prisma generate + migrate deploy -> seed (chỉ khi DB chưa có role) -> pm2 reload
# -> build frontend (thư mục tạm rồi đổi chỗ, web không trống lúc build) -> reload nginx.
set -euo pipefail

APP_DIR="/var/www/cvmatching"
BRANCH="main"
log() { echo "==> $*"; }

cd "$APP_DIR"
[ -f backend/.env ] || { echo "LỖI: thiếu backend/.env" >&2; exit 1; }
[ -f frontend/.env.production ] || { echo "LỖI: thiếu frontend/.env.production" >&2; exit 1; }

log "Lấy code mới (${BRANCH})"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"
log "Commit: $(git log --oneline -1)"

log "Backend: cài thư viện"
cd "$APP_DIR/backend"
npm ci --no-audit --no-fund
npx prisma generate
log "Backend: chạy migration"
npx prisma migrate deploy

# Seed (roles, công ty, admin, kỹ năng) chỉ chạy khi DB còn trống; seed tự bỏ qua admin đã có
ROLE_COUNT="$(node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.role.count().then((n) => { console.log(n); return p.\$disconnect(); }).catch(() => { console.log(-1); process.exit(0); });
" 2>/dev/null | tail -1)"
if [ "$ROLE_COUNT" = "0" ]; then
  log "DB chưa có dữ liệu nền: chạy seed"
  npm run seed
else
  log "Bỏ qua seed (số role: ${ROLE_COUNT})"
fi

log "Backend: khởi động / reload PM2"
pm2 startOrReload "$APP_DIR/deploy/ecosystem.config.cjs" --update-env
pm2 save
if ! systemctl is-enabled pm2-root >/dev/null 2>&1; then
  pm2 startup systemd -u root --hp /root
  pm2 save
fi

log "Frontend: build"
cd "$APP_DIR/frontend"
npm ci --no-audit --no-fund
rm -rf dist.new
NODE_OPTIONS="--max-old-space-size=1024" npx vite build --outDir dist.new --emptyOutDir
rm -rf dist.old
[ -d dist ] && mv dist dist.old
mv dist.new dist
rm -rf dist.old
chmod -R o+rX dist

log "Nginx: kiểm tra và reload"
nginx -t
systemctl reload nginx

log "Kiểm tra API"
for i in $(seq 1 15); do
  if curl -fsS http://127.0.0.1:5000/api/health >/dev/null; then
    log "API đang chạy. Deploy xong."
    exit 0
  fi
  sleep 2
done
echo "LỖI: /api/health không phản hồi. Xem: pm2 logs cv-api --lines 50 --nostream" >&2
exit 1
