import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import Logo from '../../components/layout/Logo'
import CoverageBar from '../../components/matching/CoverageBar'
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

// Khung "Ví dụ minh họa" dưới 3 dòng trên (theo yêu cầu chủ dự án): một thẻ đối chiếu MẪU để ứng viên thấy ngay hệ thống
// làm gì. Dữ liệu là ví dụ dựng sẵn, ghi rõ "Ví dụ minh họa", không phải hồ sơ hay tin thật. Dòng tổng dùng đúng
// CoverageBar của hệ thống ("x/y yêu cầu có bằng chứng (z%)", thanh trung tính): 7/8 = 87,5%. Mỗi dòng là một yêu cầu,
// câu trích nguyên văn từ CV mẫu và trạng thái (xanh ngọc = Có bằng chứng, hổ phách = Chưa chắc chắn), không điểm số
const PREVIEW = {
  job: 'Lập trình viên Frontend (React)',
  supported: 7,
  total: 8,
  rows: [
    { name: 'React', quote: '3 năm xây dựng giao diện quản lý đơn hàng bằng React', status: 'ok' },
    { name: 'TypeScript', quote: 'Chuyển toàn bộ mã nguồn dự án sang TypeScript', status: 'ok' },
    { name: 'Kiểm thử phần mềm', quote: 'Có viết một số kịch bản kiểm thử giao diện', status: 'uncertain' },
  ],
}

const PREVIEW_STATUS_LABEL = { ok: 'Có bằng chứng', uncertain: 'Chưa chắc chắn' }

// Tab theo đường dẫn: chỉ Đăng nhập / Đăng ký có tab; Quên / Đặt lại mật khẩu không có
const TAB_OF_PATH = { '/login': 'login', '/register': 'register' }

// Khung chung (layout route) của Đăng nhập, Đăng ký, Quên / Đặt lại mật khẩu. Khung KHÔNG dựng lại khi đổi qua lại
// giữa các trang này, nên vạch tab trượt được và nội dung form chuyển cảnh mượt (khóa theo đường dẫn).
// Cột trái: Logo + tên công ty, tiêu đề lớn, đoạn giới thiệu, 3 điều ứng viên làm được, khung ví dụ minh họa.
// Cột phải: khung form nổi hai tầng (tấm nền lệch phía sau + thẻ trắng viền sáng). Dưới 900px xếp dọc, cột trái chỉ
// giữ Logo + tiêu đề để form lên sớm.
function AuthLayout() {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const company = usePublicCompany()
  const companyName = company && company.name ? companyDisplayName(company.name) : ''
  const tab = TAB_OF_PATH[location.pathname]
  // Trang cần quay lại sau khi đăng nhập (state.from hoặc ?from=), chuyển tiếp khi đổi tab. Login tự kiểm là đường
  // dẫn nội bộ trước khi dùng
  const from = (location.state && location.state.from) || searchParams.get('from') || ''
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

          <figure className={styles.preview}>
            <figcaption className={styles.previewCaption}>Ví dụ minh họa: đối chiếu hồ sơ với một vị trí</figcaption>
            <div className={styles.previewCard}>
              <p className={styles.previewJob}>{PREVIEW.job}</p>
              <CoverageBar
                supported={PREVIEW.supported}
                total={PREVIEW.total}
                coverage={(PREVIEW.supported / PREVIEW.total) * 100}
              />
              <ul className={styles.previewRows}>
                {PREVIEW.rows.map((row) => (
                  <li key={row.name} className={`${styles.previewRow} ${styles[`preview_${row.status}`]}`}>
                    <div className={styles.previewRowHead}>
                      <span className={styles.previewName}>{row.name}</span>
                      <span className={styles.previewStatus}>
                        <span className={styles.previewDot} aria-hidden="true" />
                        {PREVIEW_STATUS_LABEL[row.status]}
                      </span>
                    </div>
                    <blockquote className={styles.previewQuote}>“{row.quote}”</blockquote>
                  </li>
                ))}
              </ul>
            </div>
          </figure>
        </section>

        <div className={styles.panelStack}>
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
                {/* Vạch chỉ báo trượt dưới tab đang mở (chỉ để nhìn) */}
                <span
                  className={tab === 'register' ? `${styles.tabIndicator} ${styles.tabIndicatorRight}` : styles.tabIndicator}
                  aria-hidden="true"
                />
              </nav>
            )}
            {/* key theo đường dẫn: đổi trang thì nội dung chạy hiệu ứng hiện dần + trượt nhẹ */}
            <div key={location.pathname} className={styles.panelBody}>
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

export default AuthLayout
