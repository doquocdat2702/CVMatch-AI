import { useState } from 'react'
import styles from './Auth.module.css'

// Ô mật khẩu của các trang auth, có nút chữ "Hiện" / "Ẩn" bên phải (cùng cách với ChangePasswordForm, không dùng icon).
// Nhận mọi thuộc tính của input (id, name, value, onChange, aria-*...); className là lớp của ô
function PasswordInput({ className, label, disabled, ...inputProps }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className={styles.passwordWrap}>
      <input {...inputProps} className={className} type={visible ? 'text' : 'password'} disabled={disabled} />
      {/* Tên nút là chữ đang hiện + tên ô cho trình đọc màn hình; aria-pressed báo mật khẩu đang hiện */}
      <button
        type="button"
        className={styles.passwordToggle}
        onClick={() => setVisible((value) => !value)}
        aria-pressed={visible}
        disabled={disabled}
      >
        {visible ? 'Ẩn' : 'Hiện'}
        <span className={styles.srOnly}> {label}</span>
      </button>
    </div>
  )
}

export default PasswordInput
