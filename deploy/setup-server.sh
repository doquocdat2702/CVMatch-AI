#!/usr/bin/env bash
# Cài đặt VPS Ubuntu 24.04 cho CVMatch (chạy bằng root, không tương tác, chạy lại nhiều lần không hỏng).
#   ssh root@<ip> 'bash -s' < deploy/setup-server.sh
# Làm: cập nhật hệ thống, swap 2GB, múi giờ, Node 22 LTS, MySQL, Nginx, PM2, Certbot, UFW, database + user MySQL,
# thư mục dữ liệu, clone repo, cấu hình Nginx (chỉ khi chưa có).
# KHÔNG làm: tạo backend/.env, frontend/.env.production (cần secret), chạy deploy, xin chứng chỉ HTTPS.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

REPO_URL="https://github.com/doquocdat2702/CVMatch-AI.git"
APP_DIR="/var/www/cvmatching"
DATA_DIR="/var/www/cvmatching-data"
DB_NAME="cv_matching"
DB_USER="cvapp"
SECRETS_FILE="/root/cvmatching-secrets.txt"
NODE_MAJOR=22

log() { echo "==> $*"; }

# 1. Cập nhật hệ thống
log "Cập nhật hệ thống"
apt-get update -y
apt-get -y -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold" upgrade

# 2. Swap 2GB
if swapon --show | grep -q .; then
  log "Đã có swap, bỏ qua"
else
  log "Tạo swap 2GB"
  [ -f /swapfile ] || fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
grep -q '^vm.swappiness' /etc/sysctl.conf || { echo 'vm.swappiness=10' >> /etc/sysctl.conf; sysctl -p >/dev/null; }

# 3. Múi giờ
timedatectl set-timezone Asia/Ho_Chi_Minh

# 4. Gói cơ bản
log "Cài gói cơ bản"
apt-get install -y git curl ca-certificates gnupg netcat-openbsd ufw

# 5. Node.js 22 LTS (NodeSource)
if command -v node >/dev/null && node -v | grep -q "^v${NODE_MAJOR}\."; then
  log "Đã có Node $(node -v)"
else
  log "Cài Node ${NODE_MAJOR} LTS"
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
  apt-get install -y nodejs
fi

# 6. MySQL, Nginx, Certbot
log "Cài MySQL, Nginx, Certbot"
apt-get install -y mysql-server nginx certbot python3-certbot-nginx
# MySQL trên máy 2GB RAM: giảm bộ nhớ (chỉ ghi khi chưa có file)
MYSQL_TUNE=/etc/mysql/mysql.conf.d/zz-cvmatching.cnf
if [ ! -f "$MYSQL_TUNE" ]; then
  cat > "$MYSQL_TUNE" <<'EOF'
[mysqld]
bind-address = 127.0.0.1
performance_schema = OFF
innodb_buffer_pool_size = 256M
max_connections = 50
EOF
  systemctl restart mysql
fi
systemctl enable --now mysql nginx

# 7. PM2
if command -v pm2 >/dev/null; then
  log "Đã có PM2 $(pm2 -v)"
else
  log "Cài PM2"
  npm install -g pm2
fi

# 8. Tường lửa: mở SSH TRƯỚC rồi mới bật
log "Cấu hình UFW"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

# 9. Database + user MySQL (mật khẩu lưu ở SECRETS_FILE, chạy lại thì dùng lại, không đổi)
touch "$SECRETS_FILE"
chmod 600 "$SECRETS_FILE"
DB_PASS="$(grep '^DB_PASSWORD=' "$SECRETS_FILE" | cut -d= -f2- || true)"
USER_EXISTS="$(mysql -N -e "SELECT COUNT(*) FROM mysql.user WHERE user='${DB_USER}' AND host='localhost'")"
if [ -z "$DB_PASS" ]; then
  if [ "$USER_EXISTS" != "0" ]; then
    echo "LỖI: user MySQL ${DB_USER} đã có nhưng ${SECRETS_FILE} không có DB_PASSWORD. Không tự đổi mật khẩu." >&2
    exit 1
  fi
  DB_PASS="$(set +o pipefail; tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 32)"
  echo "DB_PASSWORD=${DB_PASS}" >> "$SECRETS_FILE"
fi
log "Tạo database ${DB_NAME} và user ${DB_USER} (nếu chưa có)"
mysql -e "CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';"
mysql -e "GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost'; FLUSH PRIVILEGES;"

# 10. Thư mục dữ liệu (CV, ảnh đại diện) nằm ngoài thư mục code
mkdir -p "${DATA_DIR}/uploads"
chmod 750 "$DATA_DIR"

# 11. Clone repo
if [ -d "${APP_DIR}/.git" ]; then
  log "Đã có repo ở ${APP_DIR}"
else
  log "Clone repo"
  git clone --branch main "$REPO_URL" "$APP_DIR"
fi

# 12. Nginx: chỉ chép cấu hình khi chưa có (Certbot sửa bản trên VPS)
SITE_AVAIL=/etc/nginx/sites-available/cvmatching.conf
if [ ! -f "$SITE_AVAIL" ]; then
  log "Chép cấu hình Nginx"
  cp "${APP_DIR}/deploy/nginx/cvmatching.conf" "$SITE_AVAIL"
fi
ln -sf "$SITE_AVAIL" /etc/nginx/sites-enabled/cvmatching.conf
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

log "Xong. Node $(node -v), npm $(npm -v), PM2 $(pm2 -v), $(mysql --version | cut -d' ' -f1-4)"
