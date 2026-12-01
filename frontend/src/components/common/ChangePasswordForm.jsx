import { useId, useState } from 'react'
import { changePassword } from '../../api/auth.api'
import { getErrorMessage } from '../../utils/apiError'
import { MIN_PASSWORD_LENGTH } from '../../utils/validation'
import Button from './Button'
import styles from './ChangePasswordForm.module.css'

const EMPTY_FORM = { oldPassword: '', newPassword: '', confirmPassword: '' }

// Dữ liệu mẫu cho nút "Điền thử dữ liệu mẫu" (theo yêu cầu chủ dự án): đủ để cả 3 điều kiện chuyển sang "đạt".
// Chỉ điền vào ô, KHÔNG gửi; mật khẩu hiện tại là chuỗi mẫu nên bấm Đổi mật khẩu sẽ bị từ chối (sai mật khẩu hiện tại).
// Nút chỉ có khi chạy bản phát triển (npm run dev, import.meta.env.DEV), bản build chạy thật không có
const SAMPLE_FORM = { oldPassword: 'MatKhauCu123', newPassword: 'MatKhauMoi2026', confirmPassword: 'MatKhauMoi2026' }
const SHOW_SAMPLE_FILL = import.meta.env.DEV

// Quy tắc giống trang đăng ký: mật khẩu mới đủ độ dài, xác nhận phải khớp.
// Kiểm thêm "khác mật khẩu cũ" ngay trên form, đúng quy tắc backend đã có (auth.service.js)
function validate(form) {
  const errors = {}
  if (!form.oldPassword) {
    errors.oldPassword = 'Vui lòng nhập mật khẩu hiện tại.'
  }
  if (form.newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `Mật khẩu mới cần có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`
  } else if (form.oldPassword && form.newPassword === form.oldPassword) {
    errors.newPassword = 'Mật khẩu mới cần khác mật khẩu hiện tại.'
  }
  if (form.confirmPassword !== form.newPassword) {
    errors.confirmPassword = 'Mật khẩu xác nhận chưa khớp.'
  }
  return errors
}

// Danh sách điều kiện hiện dưới ô mật khẩu mới, cập nhật khi gõ.
// CHỈ gồm quy tắc đã có: độ dài tối thiểu (validation.js), khác mật khẩu cũ (backend), xác nhận khớp (form)
function getRules(form) {
  return [
    { key: 'length', text: `Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`, ok: form.newPassword.length >= MIN_PASSWORD_LENGTH },
    {
      key: 'different',
      text: 'Khác mật khẩu hiện tại',
      ok: form.newPassword !== '' && form.newPassword !== form.oldPassword,
    },
    {
      key: 'match',
      text: 'Nhập lại đúng mật khẩu mới',
      ok: form.confirmPassword !== '' && form.confirmPassword === form.newPassword,
    },
  ]
}

// Ô mật khẩu có nút chữ "Hiện" / "Ẩn". Cùng nhãn, gợi ý, lỗi như Input dùng chung
function PasswordField({ label, name, value, onChange, error, disabled, autoComplete, describedBy }) {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [visible, setVisible] = useState(false)
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={inputId}>
        {label}
        <span className={styles.required} aria-hidden="true">
          {' '}
          *
        </span>
      </label>
      <div className={error ? `${styles.passwordBox} ${styles.invalid}` : styles.passwordBox}>
        <input
          id={inputId}
          className={styles.passwordInput}
          type={visible ? 'text' : 'password'}
          name={name}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          disabled={disabled}
        />
        {/* Tên nút là chữ đang hiện ("Hiện" / "Ẩn") + tên ô cho trình đọc màn hình; aria-pressed báo đang hiện */}
        <button
          type="button"
          className={styles.toggle}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          disabled={disabled}
        >
          {visible ? 'Ẩn' : 'Hiện'}
          <span className={styles.srOnly}> {label.toLocaleLowerCase('vi')}</span>
        </button>
      </div>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}

// Form "Đổi mật khẩu" dùng chung cho mọi role (ứng viên, nhà tuyển dụng, quản trị viên):
// backend đổi mật khẩu cho chính tài khoản đang đăng nhập.
// Từ T35e form nằm ở trang riêng (pages/common/ChangePassword) có sẵn tiêu đề h1, nên không còn h2 riêng.
// Nút Hiện / Ẩn từng ô, danh sách điều kiện cập nhật khi gõ (T35g cho ứng viên; T35i dùng cho cả 3 role,
// bỏ prop enhanced và form cũ)
function ChangePasswordForm() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const rulesId = useId()

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    setSuccess(false)
  }

  function fillSample() {
    setForm(SAMPLE_FORM)
    setFieldErrors({})
    setError('')
    setSuccess(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess(false)

    const errors = validate(form)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setSubmitting(true)
    try {
      await changePassword({ oldPassword: form.oldPassword, newPassword: form.newPassword })
      setSuccess(true)
      // Xóa trắng form để mật khẩu không nằm lại trên màn hình
      setForm(EMPTY_FORM)
    } catch (err) {
      // Mật khẩu hiện tại sai, mật khẩu mới trùng mật khẩu cũ... lấy câu báo từ backend
      setError(getErrorMessage(err, 'Chưa đổi được mật khẩu. Vui lòng thử lại.'))
    } finally {
      setSubmitting(false)
    }
  }

  const successBox = success && (
    <div className={styles.successBox} role="status">
      <p className={styles.successTitle}>Đã đổi mật khẩu</p>
      <p className={styles.successText}>Dùng mật khẩu mới cho lần đăng nhập sau.</p>
    </div>
  )

  const errorBox = error && (
    <p className={styles.alertError} role="alert">
      {error}
    </p>
  )

  const submitButton = (
    <div className={styles.actions}>
      <Button type="submit" loading={submitting}>
        {submitting ? 'Đang đổi mật khẩu...' : 'Đổi mật khẩu'}
      </Button>
      {SHOW_SAMPLE_FILL && (
        <Button variant="ghost" onClick={fillSample} disabled={submitting}>
          Điền thử dữ liệu mẫu
        </Button>
      )}
    </div>
  )

  const rules = getRules(form)
  return (
    <div className={styles.section}>
      {successBox}
      {errorBox}
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {/* Bảng màu ấm (phía ứng viên): 2 cột, ô nhập bên trái, khung điều kiện bên phải. HR / Admin: xếp dọc như cũ */}
        <div className={styles.columns}>
          <div className={styles.fieldsCol}>
            <PasswordField
              label="Mật khẩu hiện tại"
              name="oldPassword"
              autoComplete="current-password"
              value={form.oldPassword}
              onChange={handleChange}
              error={fieldErrors.oldPassword}
              disabled={submitting}
            />
            <PasswordField
              label="Mật khẩu mới"
              name="newPassword"
              autoComplete="new-password"
              value={form.newPassword}
              onChange={handleChange}
              error={fieldErrors.newPassword}
              disabled={submitting}
              describedBy={rulesId}
            />
            <PasswordField
              label="Xác nhận mật khẩu mới"
              name="confirmPassword"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              error={fieldErrors.confirmPassword}
              disabled={submitting}
              describedBy={rulesId}
            />
          </div>

          <div className={styles.rulesBox}>
            <p className={styles.rulesTitle} aria-hidden="true">
              Điều kiện mật khẩu mới
            </p>
            {/* Không đặt aria-live: đọc lại cả danh sách mỗi lần gõ phím rất ồn.
                Ô mật khẩu mới và ô xác nhận trỏ tới danh sách bằng aria-describedby */}
            <ul id={rulesId} className={styles.rules} aria-label="Điều kiện của mật khẩu mới">
              {rules.map((rule) => (
                <li key={rule.key} className={rule.ok ? `${styles.rule} ${styles.ruleOk}` : styles.rule}>
                  <span className={styles.ruleMark} aria-hidden="true" />
                  {rule.text}
                  <span className={styles.srOnly}>{rule.ok ? ': đã đạt' : ': chưa đạt'}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {submitButton}
      </form>
    </div>
  )
}

export default ChangePasswordForm
