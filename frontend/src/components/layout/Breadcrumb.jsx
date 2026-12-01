import { Link, matchPath, useLocation } from 'react-router-dom'
import styles from './Breadcrumb.module.css'

// W9B: breadcrumb "<Mục cha> / <Trang hiện tại>" cho trang con của khu HR / Admin, đặt trong MainLayout
// ngay trên tiêu đề trang. Mục cha là mục Sidebar đang sáng; trang hiện tại trùng tiêu đề h1 của trang.
// Trang cấp một (mục Sidebar, trang công khai) không có breadcrumb.
const JOBS_RECRUITER = { label: 'Tin tuyển dụng', to: '/recruiter/jobs' }
const JOBS_ADMIN = { label: 'Tin tuyển dụng', to: '/admin/jobs' }
const ACCOUNT_RECRUITER = { label: 'Tài khoản', to: '/recruiter/profile' }
const ACCOUNT_ADMIN = { label: 'Tài khoản', to: '/admin/profile' }

const CRUMBS = [
  { path: '/recruiter/jobs/new', parent: JOBS_RECRUITER, current: 'Tạo tin tuyển dụng' },
  { path: '/recruiter/jobs/:id/edit', parent: JOBS_RECRUITER, current: 'Sửa tin tuyển dụng' },
  { path: '/recruiter/jobs/:id/requirements', parent: JOBS_RECRUITER, current: 'Yêu cầu tuyển dụng' },
  { path: '/recruiter/profile', parent: ACCOUNT_RECRUITER, current: 'Hồ sơ' },
  { path: '/recruiter/company', parent: ACCOUNT_RECRUITER, current: 'Thông tin công ty' },
  { path: '/recruiter/change-password', parent: ACCOUNT_RECRUITER, current: 'Đổi mật khẩu' },
  { path: '/admin/jobs/:id/edit', parent: JOBS_ADMIN, current: 'Sửa tin tuyển dụng' },
  { path: '/admin/jobs/:id/requirements', parent: JOBS_ADMIN, current: 'Yêu cầu tuyển dụng' },
  {
    path: '/admin/recruiters/new',
    parent: { label: 'Tài khoản người dùng', to: '/admin/users' },
    current: 'Tạo tài khoản nhà tuyển dụng',
  },
  { path: '/admin/profile', parent: ACCOUNT_ADMIN, current: 'Hồ sơ' },
  { path: '/admin/change-password', parent: ACCOUNT_ADMIN, current: 'Đổi mật khẩu' },
]

function Breadcrumb() {
  const { pathname } = useLocation()
  const crumb = CRUMBS.find((item) => matchPath(item.path, pathname))
  if (!crumb) return null

  return (
    <nav className={styles.breadcrumb} aria-label="Vị trí trang">
      <ol className={styles.list}>
        <li className={styles.item}>
          <Link className={styles.parent} to={crumb.parent.to}>
            {crumb.parent.label}
          </Link>
          <span className={styles.separator} aria-hidden="true">
            /
          </span>
        </li>
        <li className={styles.item}>
          <span className={styles.current} aria-current="page">
            {crumb.current}
          </span>
        </li>
      </ol>
    </nav>
  )
}

export default Breadcrumb
