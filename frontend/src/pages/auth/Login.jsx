import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../utils/apiError'
import { belongsToOtherRole, getRoleHome } from '../../utils/roles'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import FieldIcon from './FieldIcon'
import PasswordInput from './PasswordInput'
import styles from './Auth.module.css'

// Chỉ nhận đường dẫn nội bộ ("/jobs/5"), không nhận "//site-khac.com", "/\site-khac.com" hay URL đầy đủ,
// để trang đăng nhập không bị lợi dụng chuyển hướng ra ngoài. Không quay lại chính trang /login
function isInternalPath(path) {
  return (
    typeof path === 'string' &&
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.startsWith('/\\') &&
    !/^\/login(?:[/?#]|$)/.test(path)
  )
}

// Đăng nhập dùng chung cho Admin, Recruiter và Candidate
function Login() {
  useDocumentTitle('Đăng nhập')
  const { login, isAuthenticated, role, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  // Thông báo do trang Đăng ký hoặc Đặt lại mật khẩu gửi sang
  const notice = location.state ? location.state.notice : ''
  // Trang gửi sang (bấm "Ứng tuyển", mở URL cần đăng nhập, hết phiên): đăng nhập xong quay lại đúng trang đó.
  // Lấy từ state của router, hoặc ?from= khi axiosClient tải lại trang vì gặp 401 (QA-03)
  const rawFrom = (location.state && location.state.from) || searchParams.get('from')
  const from = isInternalPath(rawFrom) ? rawFrom : ''

  // Có trang cần quay lại thì về đó (trừ trang thuộc khu của role khác, vào sẽ ra /403),
  // không thì về trang chính của role
  function redirectPath(userRole) {
    return from && !belongsToOtherRole(from.split(/[?#]/)[0], userRole) ? from : getRoleHome(userRole)
  }

  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Đã đăng nhập thì không cần ở trang này nữa
  if (!loading && isAuthenticated) {
    return <Navigate to={redirectPath(role)} replace />
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const email = form.email.trim()
    if (!email || !form.password) {
      setError('Vui lòng nhập email và mật khẩu.')
      return
    }

    setSubmitting(true)
    try {
      const user = await login(email, form.password)
      navigate(redirectPath(user.role), { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Chưa đăng nhập được. Vui lòng thử lại.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      {/* Tab "Đăng nhập" đã nói tên trang: h1 chỉ cho trình đọc màn hình */}
      <h1 className={styles.srOnly}>Đăng nhập</h1>

      {notice && !error && <p className={styles.alertSuccess}>{notice}</p>}
      {error && (
        <p className={styles.alertError} role="alert">
          {error}
        </p>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="login-email">
            Email
          </label>
          <div className={styles.inputWrap}>
            <FieldIcon name="mail" />
            <input
              id="login-email"
              className={styles.input}
              type="email"
              name="email"
              autoComplete="email"
              placeholder="Nhập email của bạn"
              value={form.email}
              onChange={handleChange}
              disabled={submitting}
            />
          </div>
        </div>

        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor="login-password">
              Mật khẩu
            </label>
            <Link className={styles.smallLink} to="/forgot-password">
              Quên mật khẩu?
            </Link>
          </div>
          <PasswordInput
            label="Mật khẩu"
            id="login-password"
            className={styles.input}
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            disabled={submitting}
          />
        </div>

        <button className={styles.button} type="submit" disabled={submitting}>
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>

      <p className={styles.switchNote}>
        Chưa có tài khoản?{' '}
        {/* Chuyển tiếp trang cần quay lại để ứng viên mới đăng ký xong cũng về đúng job */}
        <Link className={styles.link} to="/register" state={from ? { from } : undefined}>
          Đăng ký ứng viên
        </Link>
      </p>
    </>
  )
}

export default Login
