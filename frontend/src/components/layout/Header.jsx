import { startTransition } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../common/Button'
import { useAuth } from '../../hooks/useAuth'
import { usePublicCompany } from '../../hooks/usePublicCompany'
import { companyDisplayName } from '../../utils/jobText'
import { ROLES } from '../../utils/roles'
import Logo from './Logo'
import NotificationBell from './NotificationBell'
import styles from './Header.module.css'

// Hệ thống chỉ sinh thông báo cho ứng viên (đơn đổi trạng thái) và nhà tuyển dụng (có đơn mới)
const ROLES_WITH_NOTIFICATIONS = [ROLES.CANDIDATE, ROLES.RECRUITER]

// Nút tài khoản ở góc phải (email): mở khu Tài khoản của role (Hồ sơ, Đổi mật khẩu)
const ACCOUNT_PATH = { [ROLES.ADMIN]: '/admin/profile', [ROLES.RECRUITER]: '/recruiter/profile' }

function Header() {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  // W9B: tên công ty rút gọn cạnh Logo (bỏ tiền tố loại hình doanh nghiệp, vd "DTSOFTWARE"); chưa tải được thì ẩn
  const company = usePublicCompany()
  const companyName = company && company.name ? companyDisplayName(company.name) : ''

  // Đăng xuất về trang chủ "/" (bố cục khách), không mang theo trang cũ.
  // BrowserRouter đổi route trong startTransition, nên xóa phiên cũng đặt trong transition để hai thay đổi
  // render cùng lúc; nếu xóa phiên render trước, ProtectedRoute của trang đang đứng sẽ đẩy sang /login
  function handleLogout() {
    startTransition(() => {
      logout()
      navigate('/', { replace: true })
    })
  }

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <Logo />
        {companyName && (
          <>
            <span className={styles.divider} aria-hidden="true" />
            <span className={styles.company}>{companyName}</span>
          </>
        )}
      </div>
      <div className={styles.account}>
        {/* Admin không có chuông. key theo tài khoản: đổi tài khoản thì chuông bắt đầu lại từ đầu */}
        {user && ROLES_WITH_NOTIFICATIONS.includes(role) && <NotificationBell key={user.id} role={role} />}
        {user &&
          (ACCOUNT_PATH[role] ? (
            <Link className={styles.accountLink} to={ACCOUNT_PATH[role]} title="Tài khoản">
              <span className={styles.srOnly}>Tài khoản: </span>
              <span className={styles.email}>{user.email}</span>
            </Link>
          ) : (
            <span className={styles.email}>{user.email}</span>
          ))}
        <span className={styles.divider} aria-hidden="true" />
        <Button variant="secondary" size="sm" onClick={handleLogout}>
          Đăng xuất
        </Button>
      </div>
    </header>
  )
}

export default Header
