import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { resetPassword } from '../../api/auth.api'
import { getErrorMessage } from '../../utils/apiError'
import { MIN_PASSWORD_LENGTH } from '../../utils/validation'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import PasswordInput from './PasswordInput'
import PasswordStrength from './PasswordStrength'
import styles from './Auth.module.css'

const INVALID_LINK = 'Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Vui lòng gửi yêu cầu mới.'

// Mở từ liên kết trong email: /reset-password?token=...
function ResetPassword() {
  useDocumentTitle('Đặt lại mật khẩu')
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()

  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' })
  const [error, setError] = useState('')
  // Link hỏng thì ẩn form, chỉ còn đường gửi lại yêu cầu
  const [linkInvalid, setLinkInvalid] = useState(!token)
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (form.newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Mật khẩu mới cần có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`)
      return
    }
    if (form.confirmPassword !== form.newPassword) {
      setError('Mật khẩu xác nhận chưa khớp.')
      return
    }

    setSubmitting(true)
    try {
      await resetPassword({ token, newPassword: form.newPassword })
      navigate('/login', {
        replace: true,
        state: { notice: 'Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.' },
      })
    } catch (err) {
      // Mật khẩu đã kiểm ở trên theo đúng quy tắc backend,
      // nên lỗi 400 ở đây là do token sai, hết hạn hoặc đã dùng
      if (err.response && err.response.status === 400) {
        setLinkInvalid(true)
      }
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (linkInvalid) {
    return (
      <>
        <h1 className={styles.title}>Đặt lại mật khẩu</h1>
        <p className={styles.alertError} role="alert">
          {error || INVALID_LINK}
        </p>
        <div className={styles.actions}>
          <Link className={styles.button} to="/forgot-password">
            Gửi lại liên kết
          </Link>
          <Link className={`${styles.button} ${styles.buttonSecondary}`} to="/login">
            Quay lại đăng nhập
          </Link>
        </div>
      </>
    )
  }

  return (
    <>
      <h1 className={styles.title}>Đặt lại mật khẩu</h1>

      {error && (
        <p className={styles.alertError} role="alert">
          {error}
        </p>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="reset-newPassword">
            Mật khẩu mới
          </label>
          <PasswordInput
            label="Mật khẩu mới"
            id="reset-newPassword"
            className={styles.input}
            name="newPassword"
            autoComplete="new-password"
            placeholder={`Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`}
            value={form.newPassword}
            onChange={handleChange}
            disabled={submitting}
          />
          {form.newPassword && <PasswordStrength password={form.newPassword} />}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="reset-confirmPassword">
            Xác nhận mật khẩu mới
          </label>
          <PasswordInput
            label="Xác nhận mật khẩu mới"
            id="reset-confirmPassword"
            className={styles.input}
            name="confirmPassword"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={handleChange}
            disabled={submitting}
          />
        </div>

        <button className={styles.button} type="submit" disabled={submitting}>
          {submitting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
        </button>
      </form>

      {/* Trang không kiểm token lúc vừa mở (không có API kiểm riêng): nói trước để người dùng biết vì sao link cũ báo lỗi */}
      <p className={styles.note}>Liên kết chỉ dùng được một lần và hết hạn sau 15 phút.</p>
    </>
  )
}

export default ResetPassword
