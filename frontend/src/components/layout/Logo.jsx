import { useId } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { APP_NAME } from '../../utils/appConfig'
import { ROLES } from '../../utils/roles'
import styles from './Logo.module.css'

// HR, Admin về trang Tổng quan của role; khách và ứng viên về bảng tin việc làm
const HOME_BY_ROLE = {
  [ROLES.RECRUITER]: '/recruiter/dashboard',
  [ROLES.ADMIN]: '/admin/dashboard',
}

// Hình chữ "D" của logo (theo mẫu của chủ dự án): khối D (cạnh trái thẳng, cạnh phải cong), trong lòng khoét dấu ">"
// (mũi tên hướng phải) (gợi ý "đối chiếu, tiến tới"); tô chuyển màu Xanh mực -> xanh ngọc (--color-logo-accent).
// SVG viết tay, chỉ trang trí (tên hệ thống đã có trong chữ bên cạnh / aria-label). id gradient riêng mỗi lần dùng
// (useId) vì một trang có thể có 2 Logo (header + footer)
function LogoMark() {
  const gradientId = useId()
  return (
    <svg className={styles.mark} viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--color-primary)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-logo-accent)' }} />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        fillRule="evenodd"
        d="M5.5 2.5h8a11.5 11.5 0 0 1 0 23h-8A2.5 2.5 0 0 1 3 23V5a2.5 2.5 0 0 1 2.5-2.5zM8 7.5h3.75l6.25 6.5-6.25 6.5H8l6.25-6.5z"
      />
    </svg>
  )
}

// Logo dùng chung cho SiteLayout, Header của MainLayout, footer và trang đăng nhập: hình chữ D + tên hệ thống,
// cả khối là link về trang chủ của người đang xem. Màn hình hẹp chỉ còn hình, tên vẫn nằm trong aria-label
function Logo() {
  const { isAuthenticated, role } = useAuth()
  const to = (isAuthenticated && HOME_BY_ROLE[role]) || '/'

  return (
    <Link className={styles.logo} to={to} aria-label={`${APP_NAME} - Trang chủ`}>
      <LogoMark />
      <span className={styles.name}>{APP_NAME}</span>
    </Link>
  )
}

export default Logo
