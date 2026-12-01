import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { ROLES } from '../../utils/roles'
import styles from './Sidebar.module.css'

// Icon điều hướng (W9B, nới T27 cho khu HR / Admin: chỉ icon điều hướng, không icon trang trí).
// SVG viết tay 18px, nét theo màu chữ, aria-hidden (tên mục là chữ bên cạnh)
const ICON_PROPS = {
  viewBox: '0 0 18 18',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

const ICONS = {
  // Tổng quan: 4 ô
  dashboard: (
    <>
      <rect x="2.75" y="2.75" width="5" height="5" rx="1" />
      <rect x="10.25" y="2.75" width="5" height="5" rx="1" />
      <rect x="2.75" y="10.25" width="5" height="5" rx="1" />
      <rect x="10.25" y="10.25" width="5" height="5" rx="1" />
    </>
  ),
  // Tin tuyển dụng: cặp tài liệu
  jobs: (
    <>
      <rect x="2.25" y="5.25" width="13.5" height="9.5" rx="1.5" />
      <path d="M6.5 5.25V4a1.25 1.25 0 0 1 1.25-1.25h2.5A1.25 1.25 0 0 1 11.5 4v1.25M2.25 9.5h13.5" />
    </>
  ),
  // Ứng viên gợi ý: hai người
  candidates: (
    <>
      <circle cx="6.75" cy="6" r="2.5" />
      <path d="M2.25 15c0-2.5 2-4.25 4.5-4.25s4.5 1.75 4.5 4.25" />
      <path d="M11.75 3.75a2.25 2.25 0 0 1 0 4.5M13.25 10.9c1.5.55 2.5 1.95 2.5 4.1" />
    </>
  ),
  // Đơn ứng tuyển: tờ đơn có dòng chữ
  applications: (
    <>
      <path d="M4.25 2.25h6.5l3 3v10.5h-9.5z" />
      <path d="M10.75 2.25v3h3M6.75 9h4.5M6.75 12h4.5" />
    </>
  ),
  // Tài khoản người dùng: danh sách người
  users: (
    <>
      <circle cx="6.5" cy="6" r="2.5" />
      <path d="M2 15c0-2.5 2-4.25 4.5-4.25S11 12.5 11 15M12.25 6.25h3.5M12.25 9.25h3.5M13.25 12.25h2.5" />
    </>
  ),
  // Phân quyền: khiên
  roles: (
    <>
      <path d="M9 2.25 3.75 4.25v4.5c0 3.25 2.25 5.75 5.25 7 3-1.25 5.25-3.75 5.25-7v-4.5z" />
      <path d="m6.75 9 1.5 1.5 3-3" />
    </>
  ),
  // Tài khoản: người
  account: (
    <>
      <circle cx="9" cy="6.25" r="3" />
      <path d="M3.25 15.75c0-3 2.5-5 5.75-5s5.75 2 5.75 5" />
    </>
  ),
}

// Menu theo role, đường dẫn theo docs/design.md.
// Từ T35d Sidebar chỉ phục vụ nhà tuyển dụng và quản trị viên; ứng viên dùng SiteLayout (menu ngang + AccountMenu)
// T35i: Hồ sơ, Công ty, Đổi mật khẩu gộp vào một mục "Tài khoản" (khu Tài khoản có menu con riêng);
// admin bỏ mục "Tạo nhà tuyển dụng" (mở từ nút trên trang Tài khoản người dùng).
// matches: các đường dẫn khác cũng làm mục này sáng (trang con nằm ngoài đường dẫn của mục)
const MENU_BY_ROLE = {
  [ROLES.RECRUITER]: [
    { to: '/recruiter/dashboard', label: 'Tổng quan', icon: 'dashboard' },
    { to: '/recruiter/jobs', label: 'Tin tuyển dụng', icon: 'jobs' },
    { to: '/recruiter/recommended-candidates', label: 'Ứng viên gợi ý', icon: 'candidates' },
    { to: '/recruiter/applications', label: 'Đơn ứng tuyển', icon: 'applications' },
    {
      to: '/recruiter/profile',
      label: 'Tài khoản',
      icon: 'account',
      matches: ['/recruiter/company', '/recruiter/change-password'],
    },
  ],
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Tổng quan', icon: 'dashboard' },
    { to: '/admin/users', label: 'Tài khoản người dùng', icon: 'users', matches: ['/admin/recruiters'] },
    { to: '/admin/roles', label: 'Phân quyền', icon: 'roles' },
    { to: '/admin/jobs', label: 'Tin tuyển dụng', icon: 'jobs' },
    { to: '/admin/profile', label: 'Tài khoản', icon: 'account', matches: ['/admin/change-password'] },
  ],
}

// Cùng cách so khớp với NavLink (không "end"): đúng đường dẫn hoặc trang con của nó
function isUnder(pathname, path) {
  return pathname === path || pathname.startsWith(`${path}/`)
}

function Sidebar() {
  const { role } = useAuth()
  const { pathname } = useLocation()
  const items = MENU_BY_ROLE[role] || []

  return (
    <nav className={styles.sidebar} aria-label="Menu chính">
      {/* W9B: nhãn nhóm kiểu .label dùng chung (12px in hoa, Chì); chỉ trang trí cho nhóm, nav đã có aria-label */}
      <p className={`label ${styles.group}`} aria-hidden="true">
        Điều hướng
      </p>
      <ul className={styles.list}>
        {items.map((item) => {
          // NavLink chỉ biết một đường dẫn nên tự tính trạng thái đang chọn, gắn aria-current như NavLink
          const active = [item.to, ...(item.matches || [])].some((path) => isUnder(pathname, path))
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                className={active ? `${styles.link} ${styles.active}` : styles.link}
                aria-current={active ? 'page' : undefined}
              >
                <svg className={styles.icon} {...ICON_PROPS}>
                  {ICONS[item.icon]}
                </svg>
                <span>{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export default Sidebar
