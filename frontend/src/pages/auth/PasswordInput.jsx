import { useState } from 'react'
import FieldIcon from './FieldIcon'
import styles from './Auth.module.css'

// Ô mật khẩu của các trang auth: icon ổ khóa dẫn hướng bên trái, nút chữ "Hiện" / "Ẩn" bên phải (cùng cách với
// ChangePasswordForm).
// Nhận mọi thuộc tính của input (id, name, value, onChange, aria-*...); className là lớp của ô
function PasswordInput({ className, label, disabled, ...inputProps }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className={`${styles.passwordWrap} ${styles.inputWrap}`}>
      <FieldIcon name="lock" />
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
