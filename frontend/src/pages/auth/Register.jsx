import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { register } from '../../api/auth.api'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../utils/apiError'
import { getRoleHome } from '../../utils/roles'
import { MIN_PASSWORD_LENGTH, isValidEmail } from '../../utils/validation'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import FieldIcon from './FieldIcon'
import PasswordInput from './PasswordInput'
import PasswordStrength from './PasswordStrength'
import styles from './Auth.module.css'

const EMPTY_FORM = { fullName: '', email: '', password: '', confirmPassword: '' }

// Trả về object lỗi theo từng ô, rỗng nghĩa là hợp lệ
function validate(form) {
  const errors = {}
  if (!form.fullName.trim()) {
    errors.fullName = 'Vui lòng nhập họ và tên.'
  }
  if (!form.email.trim()) {
    errors.email = 'Vui lòng nhập email.'
  } else if (!isValidEmail(form.email.trim())) {
    errors.email = 'Email không đúng định dạng.'
  }
  if (form.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Mật khẩu cần có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`
  }
  if (form.confirmPassword !== form.password) {
    errors.confirmPassword = 'Mật khẩu xác nhận chưa khớp.'
  }
  return errors
}

// Đăng ký chỉ dành cho ứng viên
function Register() {
  useDocumentTitle('Đăng ký')
  const { isAuthenticated, role, loading } = useAuth()
  const navigate = useNavigate()
  // Trang cần quay lại sau khi đăng nhập (vd job vừa bấm Ứng tuyển), chỉ chuyển tiếp cho trang Đăng nhập
  const location = useLocation()
  const from = location.state ? location.state.from : undefined

  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && isAuthenticated) {
    return <Navigate to={getRoleHome(role)} replace />
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    // Sửa ô nào thì bỏ lỗi của ô đó
    setFieldErrors((prev) => ({ ...prev, [name]: '' }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const errors = validate(form)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setSubmitting(true)
    try {
      await register({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
      })
      // API đăng ký không trả token, chuyển sang đăng nhập kèm thông báo
      navigate('/login', { state: { notice: 'Đã tạo tài khoản. Vui lòng đăng nhập.', from } })
    } catch (err) {
      setError(getErrorMessage(err, 'Chưa tạo được tài khoản. Vui lòng thử lại.'))
    } finally {
      setSubmitting(false)
    }
  }

  // Tạo props chung cho một ô nhập, gắn thông báo lỗi bằng aria-describedby
  function inputProps(name) {
    const hasError = Boolean(fieldErrors[name])
    return {
      id: `register-${name}`,
      name,
      value: form[name],
      onChange: handleChange,
      disabled: submitting,
      className: hasError ? `${styles.input} ${styles.inputInvalid}` : styles.input,
      'aria-invalid': hasError,
      'aria-describedby': hasError ? `register-${name}-error` : undefined,
    }
  }

  function renderFieldError(name) {
    if (!fieldErrors[name]) return null
    return (
      <p id={`register-${name}-error`} className={styles.fieldError}>
        {fieldErrors[name]}
      </p>
    )
  }

  return (
    <>
      {/* Tab "Đăng ký ứng viên" đã nói tên trang: h1 chỉ cho trình đọc màn hình */}
      <h1 className={styles.srOnly}>Đăng ký tài khoản ứng viên</h1>

      {error && (
        <p className={styles.alertError} role="alert">
          {error}
        </p>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="register-fullName">
            Họ và tên
          </label>
          <div className={styles.inputWrap}>
            <FieldIcon name="user" />
            <input
              type="text"
              autoComplete="name"
              maxLength={255}
              placeholder="Nhập họ và tên của bạn"
              {...inputProps('fullName')}
            />
          </div>
          {renderFieldError('fullName')}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="register-email">
            Email
          </label>
          <div className={styles.inputWrap}>
            <FieldIcon name="mail" />
            <input
              type="email"
              autoComplete="email"
              maxLength={191}
              placeholder="Nhập email của bạn"
              {...inputProps('email')}
            />
          </div>
          {renderFieldError('email')}
          {/* Nhãn trạng thái: email đúng định dạng thì báo ngay (email đã có tài khoản hay chưa do máy chủ báo khi tạo) */}
          {!fieldErrors.email && isValidEmail(form.email.trim()) && <p className={styles.fieldOk}>Email đúng định dạng</p>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="register-password">
            Mật khẩu
          </label>
          <PasswordInput
            label="Mật khẩu"
            autoComplete="new-password"
            placeholder={`Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`}
            {...inputProps('password')}
          />
          {renderFieldError('password')}
          {form.password && <PasswordStrength password={form.password} />}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="register-confirmPassword">
            Nhập lại mật khẩu
          </label>
          <PasswordInput label="Nhập lại mật khẩu" autoComplete="new-password" {...inputProps('confirmPassword')} />
          {renderFieldError('confirmPassword')}
          {/* Nhãn trạng thái của ô nhập lại: khớp thì xanh ngọc, chưa khớp thì chữ Chì (chưa phải lỗi cho tới khi bấm Tạo) */}
          {form.confirmPassword && !fieldErrors.confirmPassword && (
            <p className={form.confirmPassword === form.password ? styles.fieldOk : styles.fieldPending}>
              {form.confirmPassword === form.password ? 'Mật khẩu đã khớp' : 'Chưa khớp với mật khẩu vừa nhập'}
            </p>
          )}
        </div>

        <button className={styles.button} type="submit" disabled={submitting}>
          {submitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản ứng viên'}
        </button>
      </form>

      <p className={styles.switchNote}>
        Đã có tài khoản?{' '}
        <Link className={styles.link} to="/login" state={from ? { from } : undefined}>
          Đăng nhập
        </Link>
      </p>
    </>
  )
}

export default Register
