import { Link } from 'react-router-dom'
import Logo from '../../components/layout/Logo'
import { usePublicCompany } from '../../hooks/usePublicCompany'
import { APP_NAME } from '../../utils/appConfig'
import { companyDisplayName } from '../../utils/jobText'
import styles from './Auth.module.css'

// Ba việc ứng viên làm được trên hệ thống (cột trái). Icon SVG viết tay 20px, nét theo màu chữ, chỉ đi kèm chữ
// nên aria-hidden
const ICON_PROPS = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
}

const POINTS = [
  {
    text: 'Tải CV một lần, hệ thống đọc thành hồ sơ của bạn',
    icon: (
      <>
        <rect x="4" y="2.75" width="12" height="14.5" rx="1.75" />
        <circle cx="10" cy="8" r="2" />
        <path d="M6.75 13.5c.6-1.5 1.8-2.25 3.25-2.25s2.65.75 3.25 2.25" />
      </>
    ),
  },
  {
    text: 'Xem yêu cầu nào của vị trí đã có bằng chứng trong hồ sơ',
    icon: (
      <>
        <path d="M3.5 5.5l1.5 1.5 2.5-2.5" />
        <path d="M3.5 11.5l1.5 1.5 2.5-2.5" />
        <path d="M10 6h6.5M10 12h6.5" />
      </>
    ),
  },
  {
    text: 'Theo dõi trạng thái đơn ứng tuyển ở một nơi',
    icon: (
      <>
        <rect x="2.75" y="6" width="14.5" height="10.5" rx="1.75" />
        <path d="M7 6V4.5A1.25 1.25 0 0 1 8.25 3.25h3.5A1.25 1.25 0 0 1 13 4.5V6" />
        <path d="M2.75 10.5h14.5" />
      </>
    ),
  },
]

// Bố cục chung cho Đăng nhập, Đăng ký, Quên / Đặt lại mật khẩu (T35j; làm lại theo bản mẫu của chủ dự án):
// nền Nền có quầng xanh rất nhạt; cột trái là Logo + tên công ty, tiêu đề lớn, một đoạn giới thiệu và 3 điều ứng viên
// làm được; cột phải là khung form trên Giấy. Dưới 900px xếp dọc, cột trái chỉ giữ Logo + tiêu đề để form lên sớm.
//   tab: 'login' | 'register' hiện hàng tab Đăng nhập / Đăng ký ứng viên trên đầu khung (đây là 2 trang, nên là link);
//        không truyền (Quên / Đặt lại mật khẩu) thì khung không có tab
//   from: trang cần quay lại sau khi đăng nhập, chuyển tiếp khi đổi tab
function AuthLayout({ tab, from, children }) {
  const company = usePublicCompany()
  const companyName = company && company.name ? companyDisplayName(company.name) : ''
  const linkState = from ? { from } : undefined

  return (
    <main className={styles.authPage}>
      <div className={styles.authInner}>
        <section className={styles.intro} aria-label="Giới thiệu">
          <div className={styles.brandRow}>
            <Logo />
            {companyName && <span className={styles.companyChip}>{companyName}</span>}
          </div>
          {/* Dòng chữ lớn nhận diện, không phải tiêu đề trang (h1 là tên trang trong khung form) */}
          <p className={styles.introTitle}>Cổng tuyển dụng {companyName || APP_NAME}</p>
          <p className={styles.introText}>
            Tìm vị trí đang tuyển, so hồ sơ của bạn với yêu cầu của từng vị trí trước khi nộp đơn.
          </p>
          <ul className={styles.points}>
            {POINTS.map((point) => (
              <li key={point.text} className={styles.point}>
                <span className={styles.pointIcon}>
                  <svg {...ICON_PROPS}>{point.icon}</svg>
                </span>
                {point.text}
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.panel}>
          {tab && (
            <nav className={styles.tabs} aria-label="Đăng nhập hoặc đăng ký">
              <Link
                className={tab === 'login' ? `${styles.tab} ${styles.tabActive}` : styles.tab}
                to="/login"
                state={linkState}
                aria-current={tab === 'login' ? 'page' : undefined}
              >
                Đăng nhập
              </Link>
              <Link
                className={tab === 'register' ? `${styles.tab} ${styles.tabActive}` : styles.tab}
                to="/register"
                state={linkState}
                aria-current={tab === 'register' ? 'page' : undefined}
              >
                Đăng ký ứng viên
              </Link>
            </nav>
          )}
          {children}
        </div>
      </div>
    </main>
  )
}

export default AuthLayout
