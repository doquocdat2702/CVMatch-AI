import { MIN_PASSWORD_LENGTH } from '../../utils/validation'
import styles from './Auth.module.css'

// Mức mạnh của mật khẩu (theo yêu cầu chủ dự án): CHỈ là gợi ý trực quan, không đổi quy tắc của hệ thống (vẫn chỉ bắt
// buộc tối thiểu MIN_PASSWORD_LENGTH ký tự, như backend). Cộng điểm: đủ độ dài tối thiểu, từ 10 ký tự, có cả chữ hoa
// và chữ thường, có chữ số, có ký tự đặc biệt.
function scorePassword(password) {
  if (password.length < MIN_PASSWORD_LENGTH) return 0
  let score = 1
  if (password.length >= 10) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

// 0: chưa đủ độ dài; 1-2: yếu; 3: trung bình; 4: khá; 5: mạnh. Màu chữ đạt AA trên nền trắng
// (đỏ #A3261E, hổ phách #7A5300, xanh ngọc #047857); thanh 4 đoạn tô theo cùng màu
const LEVELS = [
  { label: `Chưa đủ ${MIN_PASSWORD_LENGTH} ký tự`, filled: 0, tone: 'weak' },
  { label: 'Yếu', filled: 1, tone: 'weak' },
  { label: 'Yếu', filled: 1, tone: 'weak' },
  { label: 'Trung bình', filled: 2, tone: 'medium' },
  { label: 'Khá', filled: 3, tone: 'good' },
  { label: 'Mạnh', filled: 4, tone: 'good' },
]

const SEGMENTS = [1, 2, 3, 4]

// Thanh đo + nhãn dưới ô mật khẩu ở trang Đăng ký. Nhãn đọc cho trình đọc màn hình qua aria-live (chỉ đổi khi mức đổi)
function PasswordStrength({ password, id }) {
  const level = LEVELS[scorePassword(password)]
  return (
    <div id={id} className={`${styles.strength} ${styles[`strength_${level.tone}`]}`}>
      <div className={styles.strengthBar} aria-hidden="true">
        {SEGMENTS.map((segment) => (
          <span
            key={segment}
            className={segment <= level.filled ? `${styles.strengthSegment} ${styles.strengthOn}` : styles.strengthSegment}
          />
        ))}
      </div>
      <p className={styles.strengthLabel} aria-live="polite">
        Độ mạnh mật khẩu: {level.label}
      </p>
    </div>
  )
}

export default PasswordStrength
