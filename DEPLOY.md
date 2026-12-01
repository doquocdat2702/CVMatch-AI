# Hướng dẫn triển khai (VPS)

Hệ thống chạy trên một VPS Ubuntu 24.04:

| Thành phần | Vị trí / cấu hình |
|---|---|
| Web | https://dmatch.duckdns.org |
| Code | `/var/www/cvmatching` (clone nhánh `main`) |
| File CV, ảnh đại diện | `/var/www/cvmatching-data/uploads` (ngoài thư mục code) |
| Backend | PM2, app `cv-api`, nghe `127.0.0.1:5000` |
| Frontend | `frontend/dist`, Nginx phục vụ trực tiếp |
| Nginx | `/etc/nginx/sites-available/cvmatching.conf` (bản gốc: `deploy/nginx/cvmatching.conf`) |
| Database | MySQL 8, DB `cv_matching`, user `cvapp@localhost` |
| Secret | `/root/cvmatching-secrets.txt` (chmod 600), `backend/.env` (chmod 600) |
| HTTPS | Certbot (Let's Encrypt), tự gia hạn bằng systemd timer |

## 1. Cập nhật code

Push code lên nhánh `main`, rồi chạy lệnh sau ở máy mình:

```bash
ssh root@163.61.182.49 'bash /var/www/cvmatching/deploy/deploy.sh'
```

Lệnh này làm lần lượt: `git pull`, `npm ci` backend, `prisma generate`, `prisma migrate deploy`, seed (chỉ khi DB chưa có
role), `pm2 startOrReload`, build frontend, kiểm tra và reload Nginx, rồi gọi `/api/health`.

- Có migration mới thì `migrate deploy` tự chạy. **Nên sao lưu DB trước** (mục 4).
- Đổi biến `VITE_*` thì sửa `frontend/.env.production` trên VPS rồi chạy lại deploy (biến được nhúng lúc build).
- Đổi `backend/.env` thì chạy `pm2 restart cv-api --update-env` (hoặc chạy lại deploy).
- `deploy.sh` KHÔNG chép đè cấu hình Nginx (Certbot đã sửa bản trên VPS để thêm HTTPS). Sửa
  `deploy/nginx/cvmatching.conf` thì phải sửa tay bản trên VPS rồi `nginx -t && systemctl reload nginx`.

## 2. Xem log

```bash
ssh root@163.61.182.49
pm2 status                              # trạng thái backend
pm2 logs cv-api --lines 100 --nostream  # log backend gần nhất
pm2 logs cv-api                         # theo dõi trực tiếp (Ctrl+C để thoát)
tail -n 100 /var/log/nginx/error.log    # lỗi Nginx
tail -n 100 /var/log/nginx/access.log   # request vào web
journalctl -u mysql --since "1 hour ago"
```

## 3. Lỗi thường gặp

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Web báo **502 Bad Gateway** | Backend không chạy | `pm2 status`, `pm2 logs cv-api --lines 50 --nostream`. Sai `.env` (thiếu `COMPANY_NAME`, `JWT_SECRET` < 32 ký tự, sai `DATABASE_URL`) thì server dừng ngay khi khởi động |
| `pm2 status` báo `errored` | Lỗi khởi động lặp lại 10 lần | Sửa nguyên nhân trong log rồi `pm2 restart cv-api --update-env` |
| Vào `/jobs/1` rồi F5 ra 404 | Thiếu `try_files ... /index.html` | Kiểm `location /` trong cấu hình Nginx |
| Gọi API bị lỗi CORS | `CLIENT_URL` / `CORS_ORIGIN` không khớp domain | Sửa `backend/.env`, `pm2 restart cv-api --update-env` |
| Tải CV lỗi **413** | File vượt `client_max_body_size` | Backend giới hạn 5MB, Nginx 10MB; file > 5MB bị từ chối là đúng |
| Phân tích CV / JD báo 503 | Thiếu / sai `GEMINI_API_KEY` hoặc hết hạn mức | Kiểm key; tạm chuyển `NLP_MODE=rule` trong `.env` rồi restart |
| Không nhận được mail quên mật khẩu | Sai App Password hoặc cổng SMTP bị chặn | Xem log `pm2 logs`; kiểm `nc -zv smtp.gmail.com 465` |
| Đăng nhập bị 429 cho mọi người | Thiếu `TRUST_PROXY=1` (mọi người chung IP của Nginx) | Đặt `TRUST_PROXY=1` trong `backend/.env`, restart |
| `npm ci` / build bị **Killed** | Hết RAM | Kiểm swap: `free -h` (setup tạo swap 2GB) |
| Chứng chỉ HTTPS sắp hết hạn | Timer gia hạn lỗi | `certbot renew --dry-run`, `systemctl list-timers | grep certbot` |
| Sau khi reboot web không chạy | PM2 chưa được đăng ký khởi động cùng hệ thống | `pm2 startup systemd -u root --hp /root && pm2 save` |

## 3b. Phương án dự phòng khi Gemini lỗi lúc demo

Chế độ `hybrid` gặp lỗi Gemini thì phân tích CV / mô tả công việc trả 503 "Phân tích bằng AI đang tạm gián đoạn..." và
giữ nguyên dữ liệu cũ (quy tắc 4.4, không tự lùi về rule). Nhận biết trong log:

```bash
ssh root@163.61.182.49 'pm2 logs cv-api --lines 100 --nostream | grep -E "\[NLP\]|HTTP (429|503)"'
```

- `HTTP 503 ... high demand`: Google quá tải model, thường tự hết sau vài phút đến vài giờ.
- `HTTP 429 ... exceeded your current quota`: key hết hạn mức (miễn phí hoặc giới hạn ngân sách), chờ hạn mức đặt lại
  hoặc dùng key của project có bật billing.
- `HTTP 401 / 403`: key sai hoặc bị thu hồi.

**Chuyển sang rule** (không gọi Gemini; vẫn bóc kỹ năng bằng từ điển, KHÔNG bóc kinh nghiệm / học vấn; yêu cầu JD rule
không phân loại được thì để Ưu tiên):

```bash
ssh root@163.61.182.49 "sed -i 's/^NLP_MODE=.*/NLP_MODE=rule/' /var/www/cvmatching/backend/.env && pm2 restart cv-api --update-env && sleep 3 && pm2 logs cv-api --lines 5 --nostream | grep NLP_MODE"
```

Dòng log phải là `NLP_MODE=rule: phân tích CV / JD bằng chỉ rule, không gọi Gemini`. CV nào đã bị "Phân tích lỗi" thì
ứng viên bấm phân tích lại.

**Đổi lại hybrid** khi Gemini ổn định:

```bash
ssh root@163.61.182.49 "sed -i 's/^NLP_MODE=.*/NLP_MODE=hybrid/' /var/www/cvmatching/backend/.env && pm2 restart cv-api --update-env && sleep 3 && pm2 logs cv-api --lines 5 --nostream | grep NLP_MODE"
```

Dòng log phải là `NLP_MODE=hybrid: phân tích CV / JD bằng rule + Gemini`. Nên chuẩn bị sẵn CV / tin đã phân tích bằng
hybrid trước buổi demo để có dữ liệu đẹp dù Gemini lỗi.

## 4. Sao lưu

```bash
# Sao lưu database (trên VPS)
mysqldump --single-transaction cv_matching | gzip > /root/backup-cv_matching-$(date +%F).sql.gz
# Sao lưu file upload
tar czf /root/backup-uploads-$(date +%F).tar.gz -C /var/www/cvmatching-data uploads
# Tải về máy mình
scp root@163.61.182.49:/root/backup-cv_matching-*.sql.gz .
```

## 5. Kết nối MySQL Workbench qua SSH tunnel

MySQL chỉ nghe `127.0.0.1` trên VPS và cổng 3306 không mở ra ngoài, nên kết nối qua SSH.

1. Workbench → **Database → Manage Connections → New**.
2. **Connection Method**: `Standard TCP/IP over SSH`.
3. **SSH Hostname**: `163.61.182.49:22`, **SSH Username**: `root`, **SSH Key File**: file private key dùng để SSH vào VPS.
4. **MySQL Hostname**: `127.0.0.1`, **MySQL Server Port**: `3306`.
5. **Username**: `cvapp`, **Password**: bấm *Store in Vault* rồi dán `DB_PASSWORD` trong `/root/cvmatching-secrets.txt`
   (xem bằng `ssh root@163.61.182.49 'cat /root/cvmatching-secrets.txt'`).
6. **Default Schema**: `cv_matching` → **Test Connection**.

Hoặc mở tunnel bằng dòng lệnh rồi kết nối Workbench tới `127.0.0.1:3307`:

```bash
ssh -N -L 3307:127.0.0.1:3306 root@163.61.182.49
```

## 6. Cài lại từ đầu (VPS mới)

1. `ssh root@<ip> 'bash -s' < deploy/setup-server.sh` (swap, Node 22, MySQL, Nginx, PM2, Certbot, UFW, DB + user, clone repo).
2. Tạo `backend/.env` theo `backend/.env.example` (giá trị production bên dưới), `chmod 600`.
3. Tạo `frontend/.env.production` theo `frontend/.env.production.example`.
4. `ssh root@<ip> 'bash /var/www/cvmatching/deploy/deploy.sh'`.
   **Lần đầu sẽ dừng ở migration `20261126071846_add_job_salary` (lỗi P3018, "Table 'cv_matching.job' doesn't exist")**:
   migration này sinh trên Windows nên ghi tên bảng chữ thường `job`, MySQL trên Linux phân biệt hoa thường (bảng là
   `Job`). Không sửa file migration (lệch checksum với DB local đã chạy nó). Xử lý trên VPS một lần:
   ```bash
   cd /var/www/cvmatching/backend
   mysql cv_matching -e 'ALTER TABLE `Job` ADD COLUMN `salary` VARCHAR(100) NULL;'
   npx prisma migrate resolve --applied 20261126071846_add_job_salary
   bash /var/www/cvmatching/deploy/deploy.sh
   ```
   Migration tạo sau này: kiểm tên bảng trong file `migration.sql` đúng hoa thường như `schema.prisma` trước khi push.
5. `certbot --nginx -d <domain> --non-interactive --agree-tos -m <email> --redirect`.

Giá trị production cần có trong `backend/.env`:

```
NODE_ENV=production
PORT=5000
HOST=127.0.0.1
TRUST_PROXY=1
DATABASE_URL="mysql://cvapp:<DB_PASSWORD>@127.0.0.1:3306/cv_matching"
JWT_SECRET="<chuỗi ngẫu nhiên >= 32 ký tự>"
CLIENT_URL="https://dmatch.duckdns.org"
UPLOAD_DIR="/var/www/cvmatching-data/uploads"
COMPANY_NAME="..."
ADMIN_EMAIL="..."
ADMIN_PASSWORD="..."
NLP_MODE=hybrid
GEMINI_API_KEY="..."
MAIL_USER="..."
MAIL_APP_PASSWORD="..."
```

Không đặt `FRONTEND_URL`, `CORS_ORIGIN` thì cả hai lấy theo `CLIENT_URL`.
