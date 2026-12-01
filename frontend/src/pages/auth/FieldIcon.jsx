import styles from './Auth.module.css'

// Icon dẫn hướng bên trái ô nhập của các trang tài khoản (theo yêu cầu chủ dự án): phong bì (email), ổ khóa (mật khẩu),
// người (họ tên). SVG viết tay 18px, nét theo màu chữ, chỉ trang trí cho nhãn đã có nên aria-hidden
const PATHS = {
  mail: (
    <>
      <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
      <path d="M3 6l7 5 7-5" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="8.5" width="12" height="8.5" rx="2" />
      <path d="M6.75 8.5V6.25a3.25 3.25 0 0 1 6.5 0V8.5" />
    </>
  ),
  user: (
    <>
      <circle cx="10" cy="7" r="3.25" />
      <path d="M3.75 17c.9-3 3.3-4.5 6.25-4.5s5.35 1.5 6.25 4.5" />
    </>
  ),
}

function FieldIcon({ name }) {
  return (
    <svg
      className={styles.fieldIcon}
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}

export default FieldIcon
