import { useState } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../../api/auth.api'
import { getErrorMessage } from '../../utils/apiError'
import { CONTACT_EMAIL } from '../../utils/appConfig'
import { isValidEmail } from '../../utils/validation'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import FieldIcon from './FieldIcon'
import styles from './Auth.module.css'

// Luôn hiện cùng một câu dù email có tài khoản hay không,
// để người ngoài không dò được email nào đã đăng ký
const SENT_MESSAGE = 'Nếu email đã đăng ký tài khoản, hướng dẫn đặt lại mật khẩu đã được gửi tới email đó.'

function ForgotPassword() {
  useDocumentTitle('Quên mật khẩu')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const value = email.trim()
    if (!value) {
      setError('Vui lòng nhập email.')
      return
    }
    if (!isValidEmail(value)) {
      setError('Email không đúng định dạng.')
      return
    }

    setSubmitting(true)
    try {
      await forgotPassword({ email: value })
      setSent(true)
    } catch (err) {
      // Chỉ lỗi không liên quan tới email mới tới đây: gửi quá nhiều lần, mất kết nối...
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <h1 className={styles.title}>Quên mật khẩu</h1>

      {sent ? (
        <p className={styles.alertSuccess} role="status">
          {SENT_MESSAGE}
        </p>
      ) : (
        <>
          {error && (
            <p className={styles.alertError} role="alert">
              {error}
            </p>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="forgot-email">
                Email
              </label>
              <div className={styles.inputWrap}>
                <FieldIcon name="mail" />
                <input
                  id="forgot-email"
                  className={styles.input}
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <button className={styles.button} type="submit" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi hướng dẫn'}
            </button>
          </form>
        </>
      )}

      {/* W2: câu chung cho mọi tài khoản, không nhắc vai. Không khai báo VITE_CONTACT_EMAIL thì ẩn cả dòng */}
      {CONTACT_EMAIL && (
        <p className={styles.note}>
          Không nhận được email sau vài phút? Vui lòng liên hệ bộ phận tuyển dụng qua{' '}
          <a className={styles.link} href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      )}
      <p className={styles.note}>
        <Link className={styles.link} to="/login">
          Quay lại đăng nhập
        </Link>
      </p>
    </>
  )
}

export default ForgotPassword
