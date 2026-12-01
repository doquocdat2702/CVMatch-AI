import { useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { ROLES } from '../../utils/roles'
import AccountMenu from './AccountMenu'
import Logo from './Logo'
import NotificationBell from './NotificationBell'
import SiteFooter from './SiteFooter'
import styles from './SiteLayout.module.css'

// Menu chính của khách và ứng viên (T35d). Trang riêng của ứng viên nằm trong AccountMenu
const NAV_ITEMS = [
  { to: '/', label: 'Việc làm' },
  { to: '/about', label: 'Giới thiệu' },
  { to: '/contact', label: 'Liên hệ' },
]

// NavLink "/" chỉ sáng ở đúng "/", nhưng chi tiết một tin và chi tiết đối chiếu (tab Gợi ý)
// vẫn thuộc mục "Việc làm" nên vẫn gạch chân mục này (aria-current chỉ gắn ở đúng trang danh sách)
function isJobsSection(pathname) {
  return pathname.startsWith('/jobs/') || pathname.startsWith('/candidate/recommended-jobs/')
}

// Khung kiểu trang tuyển dụng cho khách và ứng viên: menu ngang trên cùng, không Sidebar,
// nội dung căn giữa. Dưới 900px header thành 2 hàng (Logo + tài khoản, rồi menu chính).
// HR và Admin vẫn dùng MainLayout (Header + Sidebar)
function SiteLayout() {
  const { user, role, isAuthenticated } = useAuth()
  const location = useLocation()
  const isCandidate = isAuthenticated && role === ROLES.CANDIDATE
  const navListRef = useRef(null)
  // Con trượt trắng của menu viên nang: vị trí + độ rộng theo mục đang sáng; null = không mục nào sáng (vd trang Hồ sơ)
  const [thumb, setThumb] = useState(null)
  // Lần đo đầu đặt thẳng vào chỗ, không trượt từ mép trái vào
  const [thumbReady, setThumbReady] = useState(false)

  // Đo lại khi đổi trang và khi đổi cỡ cửa sổ / font tải xong (chữ đổi độ rộng)
  useLayoutEffect(() => {
    const list = navListRef.current
    if (!list) return undefined
    function measure() {
      const active = list.querySelector(`.${styles.navActive}`)
      if (!active) {
        setThumb(null)
        return
      }
      // Tọa độ thật (lấy cả phần lẻ px), tính từ mép trong viền của viên nang: con trượt định vị theo mép đó
      const listBox = list.getBoundingClientRect()
      const linkBox = active.getBoundingClientRect()
      setThumb({ left: linkBox.left - listBox.left - list.clientLeft, width: linkBox.width })
    }
    measure()
    // Theo dõi cả viên nang lẫn từng mục: font tự host tải xong làm chữ đổi độ rộng
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    list.querySelectorAll('a').forEach((link) => observer.observe(link))
    let alive = true
    if (document.fonts) document.fonts.ready.then(() => alive && measure())
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [location.pathname])

  useLayoutEffect(() => {
    if (thumb && !thumbReady) {
      const frame = requestAnimationFrame(() => setThumbReady(true))
      return () => cancelAnimationFrame(frame)
    }
    return undefined
  }, [thumb, thumbReady])

  function navLinkClass(isActive) {
    return isActive ? `${styles.navLink} ${styles.navActive}` : styles.navLink
  }

  // Gửi kèm trang đang xem để đăng nhập / đăng ký xong quay lại đúng chỗ
  const returnState = { from: `${location.pathname}${location.search}` }

  return (
    // data-layout="site" (W6): bo góc 12px, đổ bóng, icon chức năng chỉ áp trong bố cục này, khu HR / Admin không đổi.
    <div className={styles.layout} data-layout="site">
      <header className={styles.header}>
        <div className={styles.bar}>
          <div className={styles.brand}>
            <Logo />
          </div>

          {/* Menu viên nang (nền Subtle) + con trượt trắng nổi khối có vạch nhấn, trượt tới mục đang mở.
              Con trượt chỉ để nhìn (aria-hidden); mục đang mở vẫn nhận ra bằng chữ đậm + aria-current */}
          <nav className={styles.nav} aria-label="Menu chính">
            <ul className={styles.navList} ref={navListRef}>
              <li
                role="presentation"
                aria-hidden="true"
                className={`${styles.navThumb} ${thumbReady ? styles.navThumbAnimated : ''}`}
                style={
                  thumb
                    ? { width: `${thumb.width}px`, transform: `translateX(${thumb.left}px)` }
                    : { opacity: 0 }
                }
              />
              {NAV_ITEMS.map((item) => {
                const sectionActive = item.to === '/' && isJobsSection(location.pathname)
                return (
                  <li key={item.to} className={styles.navItem}>
                    {/* NavLink tự gắn aria-current="page" ở trang đang mở */}
                    <NavLink to={item.to} end className={({ isActive }) => navLinkClass(isActive || sectionActive)}>
                      {item.label}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className={styles.actions}>
            {isCandidate ? (
              <>
                {/* key theo tài khoản: đổi tài khoản thì chuông và menu tài khoản bắt đầu lại từ đầu */}
                <NotificationBell key={`bell-${user.id}`} role={role} />
                <AccountMenu key={`account-${user.id}`} />
              </>
            ) : (
              <>
                <Link className={styles.loginLink} to="/login" state={returnState}>
                  Đăng nhập
                </Link>
                <Link className={styles.registerButton} to="/register" state={returnState}>
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* flex: 1 trong khung cột cao tối thiểu 100vh: trang ít nội dung thì footer vẫn sát đáy màn hình */}
      <main className={styles.content}>
        <div className={styles.inner}>
          <Outlet />
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}

export default SiteLayout
