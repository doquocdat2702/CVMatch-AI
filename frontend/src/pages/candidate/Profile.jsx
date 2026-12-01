import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { deleteAvatar, getMyProfile, updateMyProfile, uploadAvatar } from '../../api/candidate.api'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'
import Loading from '../../components/common/Loading'
import Modal from '../../components/common/Modal'
import Textarea from '../../components/common/Textarea'
import PageHeader from '../../components/layout/PageHeader'
import Panel from '../../components/layout/Panel'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { getErrorMessage } from '../../utils/apiError'
import { formatMonthYear } from '../../utils/format'
import { getInitials } from '../../utils/initials'
import { PROFILE_SOURCE_LABEL } from '../../utils/labels'
import { groupProfileSkills } from '../../utils/skillLabel'
import { LINK_FIELDS, WEB_LINK_MAX_LENGTH, checkWebLink, isWebLink, shortWebLink } from '../../utils/webLink'
import styles from './Profile.module.css'

// 4 trường ứng viên tự sửa; maxLength khớp độ dài cột trong database
const FIELDS = [
  { name: 'fullName', label: 'Họ và tên', required: true, maxLength: 255, autoComplete: 'name' },
  { name: 'phone', label: 'Số điện thoại', type: 'tel', maxLength: 50, autoComplete: 'tel' },
  { name: 'address', label: 'Địa chỉ', maxLength: 255, autoComplete: 'street-address' },
  {
    name: 'headline',
    label: 'Tiêu đề hồ sơ',
    maxLength: 255,
    hint: 'Một dòng giới thiệu bản thân, ví dụ: Kế toán tổng hợp, 3 năm kinh nghiệm',
  },
]

// Mục tiêu nghề nghiệp (T35k): ô nhiều dòng, khớp giới hạn của backend
const OBJECTIVE_MAX_LENGTH = 1000

const EMPTY_FORM = { fullName: '', phone: '', address: '', headline: '', githubUrl: '', linkedinUrl: '', objective: '' }
const EMPTY_DETAILS = { skills: [], experiences: [], educations: [] }

// Chỉ lấy các trường ứng viên tự sửa, null đổi thành chuỗi rỗng để đưa vào ô nhập
function pickFields(profile) {
  return {
    fullName: profile.fullName || '',
    phone: profile.phone || '',
    address: profile.address || '',
    headline: profile.headline || '',
    githubUrl: profile.githubUrl || '',
    linkedinUrl: profile.linkedinUrl || '',
    objective: profile.objective || '',
  }
}

// Liên kết ở chế độ xem (T35m): dạng gọn github.com/tentaikhoan, mở tab mới. Giá trị không phải http(s) (dữ liệu lạ)
// chỉ hiện chữ, không bao giờ thành href
function WebLinkValue({ value, emptyClassName, linkClassName }) {
  if (!value) return <span className={emptyClassName}>Chưa cập nhật</span>
  if (!isWebLink(value)) return value
  return (
    <a className={linkClassName} href={value} target="_blank" rel="noopener noreferrer">
      {shortWebLink(value)}
    </a>
  )
}

// Mới nhất trước; mục không có ngày bắt đầu xếp cuối
function byStartDesc(a, b) {
  const left = a.startDate ? new Date(a.startDate).getTime() : -Infinity
  const right = b.startDate ? new Date(b.startDate).getTime() : -Infinity
  return right - left
}

// "03/2020 – 12/2022", đang làm (không có ngày kết thúc) thì "03/2020 – hiện tại"
function formatPeriod(item) {
  if (!item.startDate) return ''
  return `${formatMonthYear(item.startDate)} – ${item.endDate ? formatMonthYear(item.endDate) : 'hiện tại'}`
}

// Khối rỗng của Kỹ năng / Kinh nghiệm / Học vấn: một câu hướng dẫn + link sang trang CV
function EmptyGuide({ text }) {
  return (
    <div className={styles.emptyGuide}>
      <p className={styles.emptyText}>{text}</p>
      <Link className={styles.guideLink} to="/candidate/cvs">
        Tải CV và phân tích
      </Link>
    </div>
  )
}

// Link chỉnh dữ liệu đọc từ CV: các khối ở trang này chỉ đọc, sửa ở trang Kết quả phân tích CV
const EDIT_PARSED_LINK = (
  <Link className={styles.editLink} to="/candidate/cvs/parsed">
    Chỉnh sửa ở Kết quả phân tích CV
  </Link>
)

// Trang Hồ sơ trong khu Tài khoản (T35g; bố cục hai cột theo bản mẫu của chủ dự án): Thông tin cá nhân + mục tiêu
// (sửa trực tiếp, email chỉ đọc) và 3 khối chỉ đọc
// lấy từ dữ liệu hồ sơ hiện có (GET /candidates/me): Kỹ năng (chip, nhãn nguồn), Kinh nghiệm, Học vấn (dòng thời gian)
function Profile() {
  useDocumentTitle('Hồ sơ')
  // Họ tên trên nút tài khoản (AccountMenu) lấy từ AuthContext: lưu xong thì cập nhật để nút đổi tên ngay
  const { user, setProfileName } = useAuth()
  // Khung tóm tắt của khu Tài khoản: lưu xong thì đếm lại mục hồ sơ
  const account = useOutletContext()
  const [profile, setProfile] = useState(EMPTY_FORM)
  const [details, setDetails] = useState(EMPTY_DETAILS)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  // Tăng số này để tải lại hồ sơ (nút Thử lại)
  const [reloadKey, setReloadKey] = useState(0)

  // Form là bản nháp luôn mở để sửa (làm lại giao diện: bỏ bước "Sửa thông tin"), chỉ ghi vào profile khi lưu thành công
  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  // Ảnh đại diện (T35k): data URI từ GET /candidates/me, null thì hiện vòng tròn chữ cái đầu
  const [avatar, setAvatar] = useState(null)
  const [avatarBusy, setAvatarBusy] = useState('') // 'upload' | 'delete' | ''
  const [avatarError, setAvatarError] = useState('')
  const [confirmDeleteAvatar, setConfirmDeleteAvatar] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    let ignore = false
    getMyProfile({ withAvatar: true })
      .then((result) => {
        if (ignore) return
        setProfile(pickFields(result.data))
        setForm(pickFields(result.data))
        setAvatar(result.data.avatar || null)
        setDetails({
          skills: result.data.skills || [],
          experiences: [...(result.data.experiences || [])].sort(byStartDesc),
          educations: [...(result.data.educations || [])].sort(byStartDesc),
        })
      })
      .catch((err) => {
        if (!ignore) setLoadError(getErrorMessage(err, 'Không tải được hồ sơ.'))
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [reloadKey])

  function handleRetry() {
    setLoadError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  // Hủy: bỏ bản nháp, các ô về đúng hồ sơ đã lưu
  function resetForm() {
    setForm(profile)
    setFieldErrors({})
    setSaveError('')
  }

  function handleChange(event) {
    const { name, value } = event.target
    setSaved(false)
    setForm((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => {
      // Ô liên kết đang báo lỗi: kiểm lại ngay khi gõ để lỗi mất khi đã sửa đúng (không báo lỗi khi đang gõ lần đầu)
      const linkField = LINK_FIELDS.find((field) => field.name === name)
      return { ...prev, [name]: linkField && prev[name] ? checkWebLink(value, linkField) : '' }
    })
  }

  // Rời ô liên kết: báo lỗi ngay dưới ô nếu nhập sai
  function handleLinkBlur(event) {
    const linkField = LINK_FIELDS.find((field) => field.name === event.target.name)
    setFieldErrors((prev) => ({ ...prev, [linkField.name]: checkWebLink(event.target.value, linkField) }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaveError('')

    const fullName = form.fullName.trim()
    const errors = {}
    if (!fullName) errors.fullName = 'Vui lòng nhập họ và tên.'
    for (const field of LINK_FIELDS) {
      const message = checkWebLink(form[field.name], field)
      if (message) errors[field.name] = message
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setSaving(true)
    try {
      // Gửi đủ các trường: trường để trống thì backend xóa giá trị cũ. Mục tiêu giữ xuống dòng, backend cắt khoảng trắng thừa
      const result = await updateMyProfile({
        fullName,
        phone: form.phone.trim(),
        address: form.address.trim(),
        headline: form.headline.trim(),
        githubUrl: form.githubUrl.trim(),
        linkedinUrl: form.linkedinUrl.trim(),
        objective: form.objective,
      })
      setProfile(pickFields(result.data))
      setForm(pickFields(result.data))
      setProfileName((result.data.fullName || '').trim())
      setSaved(true)
      if (account) account.refreshProfile()
    } catch (err) {
      const message = getErrorMessage(err, 'Chưa lưu được hồ sơ. Vui lòng thử lại.')
      // Lỗi liên kết từ API (câu bắt đầu bằng "Liên kết GitHub" / "Liên kết LinkedIn"): hiện dưới đúng ô
      const linkField = LINK_FIELDS.find((field) => message.startsWith(field.errorLabel))
      if (linkField) setFieldErrors((prev) => ({ ...prev, [linkField.name]: message }))
      else setSaveError(message)
    } finally {
      setSaving(false)
    }
  }

  // Chọn file xong thì tải lên ngay; backend kiểm định dạng (byte đầu file) và dung lượng, lỗi hiện dưới nút
  async function handleAvatarChange(event) {
    const file = event.target.files && event.target.files[0]
    // Xóa lựa chọn để chọn lại đúng file đó (sau khi báo lỗi) vẫn kích hoạt onChange
    event.target.value = ''
    if (!file) return
    setAvatarError('')
    setAvatarBusy('upload')
    try {
      const result = await uploadAvatar(file)
      setAvatar(result.data.avatar || null)
      if (account) account.refreshProfile()
    } catch (err) {
      setAvatarError(getErrorMessage(err, 'Chưa tải được ảnh. Vui lòng thử lại.'))
    } finally {
      setAvatarBusy('')
    }
  }

  async function handleAvatarDelete() {
    setAvatarError('')
    setAvatarBusy('delete')
    try {
      const result = await deleteAvatar()
      setAvatar(result.data.avatar || null)
      setConfirmDeleteAvatar(false)
      if (account) account.refreshProfile()
    } catch (err) {
      setConfirmDeleteAvatar(false)
      setAvatarError(getErrorMessage(err, 'Chưa xóa được ảnh. Vui lòng thử lại.'))
    } finally {
      setAvatarBusy('')
    }
  }

  if (loading) {
    return <Loading text="Đang tải hồ sơ..." />
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Hồ sơ" />
        <p className={styles.alertError} role="alert">
          {loadError}
        </p>
        <Button variant="secondary" onClick={handleRetry}>
          Thử lại
        </Button>
      </>
    )
  }

  const email = user ? user.email : ''
  // Bản nháp khác hồ sơ đã lưu: bật nút Hủy (đưa về như đã lưu)
  const dirty = Object.keys(EMPTY_FORM).some((key) => form[key] !== profile[key])
  const busy = saving || Boolean(avatarBusy)

  // Ô nhập của một trường trong FIELDS
  function renderField(name) {
    const field = FIELDS.find((item) => item.name === name)
    return (
      <Input
        label={field.label}
        name={field.name}
        type={field.type || 'text'}
        required={field.required}
        maxLength={field.maxLength}
        autoComplete={field.autoComplete}
        hint={field.hint}
        value={form[field.name]}
        onChange={handleChange}
        error={fieldErrors[field.name]}
        disabled={saving}
      />
    )
  }

  return (
    <>
      <PageHeader title="Hồ sơ" />

      {saved && (
        <p className={styles.alertSuccess} role="status">
          Đã lưu thay đổi.
        </p>
      )}

      {/* Làm lại giao diện theo bản mẫu của chủ dự án: hai cột từ 1200px. Trái: thông tin cá nhân (sửa trực tiếp,
          không còn bước bấm "Sửa thông tin"), mục tiêu nghề nghiệp, kỹ năng. Phải: kinh nghiệm, học vấn (chỉ đọc,
          sửa ở trang Kết quả phân tích CV như trước). Nút Lưu / Hủy ở cuối trang. Không thêm, bớt chức năng */}
      <form className={styles.layout} onSubmit={handleSubmit} noValidate>
        <div className={styles.colMain}>
          <Panel title="Thông tin cá nhân">
            {saveError && (
              <p className={styles.alertError} role="alert">
                {saveError}
              </p>
            )}
            <div className={styles.identity}>
              {/* Ảnh đại diện (T35k): tải / xóa chạy ngay, không chờ nút Lưu */}
              <div className={styles.avatarBlock}>
                {avatar ? (
                  <img className={styles.avatarImage} src={avatar} alt="Ảnh đại diện" />
                ) : (
                  <span className={styles.avatarInitials} aria-hidden="true">
                    {getInitials(profile.fullName, email)}
                  </span>
                )}
                <div className={styles.avatarActions}>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    loading={avatarBusy === 'upload'}
                    disabled={Boolean(avatarBusy)}
                  >
                    {avatarBusy === 'upload' ? 'Đang tải ảnh...' : avatar ? 'Đổi ảnh đại diện' : 'Tải ảnh lên'}
                  </Button>
                  {avatar && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteAvatar(true)}
                      disabled={Boolean(avatarBusy)}
                    >
                      Xóa ảnh
                    </Button>
                  )}
                </div>
                <p className={styles.avatarHint}>JPEG hoặc PNG, tối đa 1 MB.</p>
                {avatarError && (
                  <p className={styles.avatarError} role="alert">
                    {avatarError}
                  </p>
                )}
                {/* Ô chọn file thật được ẩn, nút mở nó. accept chỉ lọc sẵn trong hộp chọn file; backend kiểm thật */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  hidden
                  onChange={handleAvatarChange}
                />
              </div>

              <div className={styles.fields}>
                {renderField('fullName')}
                {/* Email đăng nhập chỉ đọc: trình bày như ô nhập bị khóa */}
                <div className={styles.readonlyField}>
                  <span className="label" id="profile-email-label">
                    Email
                  </span>
                  <span className={styles.readonlyBox} aria-labelledby="profile-email-label">
                    {email}
                  </span>
                  <span className={styles.readonlyHint}>Email dùng để đăng nhập, không đổi được ở đây.</span>
                </div>
                <div className={styles.pair}>
                  {renderField('phone')}
                  {renderField('address')}
                </div>
                {renderField('headline')}
                {/* Liên kết GitHub / LinkedIn (T35m): kiểm khi rời ô và khi lưu, cùng quy tắc với backend */}
                <div className={styles.pair}>
                  {LINK_FIELDS.map((field) => (
                    <Input
                      key={field.name}
                      label={field.label}
                      name={field.name}
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      maxLength={WEB_LINK_MAX_LENGTH}
                      placeholder={field.example}
                      value={form[field.name]}
                      onChange={handleChange}
                      onBlur={handleLinkBlur}
                      error={fieldErrors[field.name]}
                      disabled={saving}
                    />
                  ))}
                </div>
                {/* Liên kết đã lưu mở được ngay (tab mới), chỉ giá trị http(s) hợp lệ mới thành link */}
                {(isWebLink(profile.githubUrl) || isWebLink(profile.linkedinUrl)) && (
                  <p className={styles.savedLinks}>
                    {LINK_FIELDS.filter((field) => isWebLink(profile[field.name])).map((field) => (
                      <WebLinkValue
                        key={field.name}
                        value={profile[field.name]}
                        emptyClassName={styles.empty}
                        linkClassName={styles.link}
                      />
                    ))}
                  </p>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="Mục tiêu nghề nghiệp">
            <Textarea
              // Tiêu đề khung đã là "Mục tiêu nghề nghiệp": ô không lặp nhãn, đặt tên cho trình đọc màn hình
              aria-label="Mục tiêu nghề nghiệp"
              name="objective"
              rows={5}
              maxLength={OBJECTIVE_MAX_LENGTH}
              value={form.objective}
              onChange={handleChange}
              error={fieldErrors.objective}
              // Phân tích CV chỉ điền mục tiêu khi ô đang trống (không ghi đè), nên ô có nội dung thì nhắc cách lấy
              // mục tiêu từ CV mới. Nằm trong hint nên trình đọc màn hình đọc cùng bộ đếm (aria-describedby)
              hint={
                <>
                  {`Còn ${OBJECTIVE_MAX_LENGTH - form.objective.length} ký tự.`}
                  {form.objective.trim() !== '' && (
                    <span className={styles.hintLine}>
                      Xóa trống ô này rồi phân tích lại CV nếu muốn lấy mục tiêu từ CV mới.
                    </span>
                  )}
                </>
              }
              disabled={saving}
            />
          </Panel>

          <Panel title="Kỹ năng">
            {details.skills.length === 0 ? (
              <EmptyGuide text="Hồ sơ chưa có kỹ năng. Tải CV lên và phân tích để bổ sung." />
            ) : (
              <>
                <ul className={styles.chips}>
                  {/* T35j: nhãn là tên Skill (hoặc tên đã bỏ ngoặc), phần trong ngoặc là ghi chú nhỏ; gộp mục trùng.
                      Kỹ năng đã xác nhận: nền xanh lá nhạt + dấu tích; chưa xác nhận: nền Nền. Chữ ẩn đọc trạng thái */}
                  {groupProfileSkills(details.skills).map((skill) => (
                    <li
                      key={skill.key}
                      className={skill.isConfirmed ? `${styles.chip} ${styles.chipConfirmed}` : styles.chip}
                    >
                      <span className={styles.chipName}>{skill.label}</span>
                      {skill.note && <span className={styles.chipNote}>{skill.note}</span>}
                      {PROFILE_SOURCE_LABEL[skill.source] && (
                        <span className={styles.chipSource}>{PROFILE_SOURCE_LABEL[skill.source]}</span>
                      )}
                      {/* width / height ghi sẵn trên thẻ: nếu CSS chưa nạp (trình duyệt giữ bản cũ) SVG vẫn 16px, không bung
                          thành 300x150 mặc định. Màu đặt bằng biến của variables.css ngay trên từng hình */}
                      {skill.isConfirmed ? (
                        <svg
                          className={styles.chipTick}
                          width="16"
                          height="16"
                          viewBox="0 0 16 16"
                          aria-hidden="true"
                          focusable="false"
                        >
                          <circle cx="8" cy="8" r="7" style={{ fill: 'var(--color-success-text)' }} />
                          <path
                            d="M4.75 8.25l2.25 2.25 4.25-4.5"
                            fill="none"
                            style={{ stroke: 'var(--color-on-primary)' }}
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : null}
                      <span className={styles.srOnly}>{skill.isConfirmed ? ', đã xác nhận' : ', chưa xác nhận'}</span>
                    </li>
                  ))}
                </ul>
                {EDIT_PARSED_LINK}
              </>
            )}
          </Panel>
        </div>

        <div className={styles.colSide}>
          <Panel title="Kinh nghiệm">
            {details.experiences.length === 0 ? (
              <EmptyGuide text="Hồ sơ chưa có kinh nghiệm. Bạn có thể phân tích CV hoặc tự thêm ở trang Kết quả phân tích CV." />
            ) : (
              <>
                <ol className={styles.timeline}>
                  {details.experiences.map((item) => (
                    <li key={item.id} className={styles.timelineItem}>
                      <div className={styles.itemHead}>
                        <p className={styles.itemTitle}>{item.position}</p>
                        {formatPeriod(item) && <p className={styles.itemPeriod}>{formatPeriod(item)}</p>}
                      </div>
                      {item.companyName && <p className={styles.itemSub}>{item.companyName}</p>}
                      {item.description && <p className={styles.itemText}>{item.description}</p>}
                    </li>
                  ))}
                </ol>
                {EDIT_PARSED_LINK}
              </>
            )}
          </Panel>

          <Panel title="Học vấn">
            {details.educations.length === 0 ? (
              <EmptyGuide text="Hồ sơ chưa có học vấn. Bạn có thể phân tích CV hoặc tự thêm ở trang Kết quả phân tích CV." />
            ) : (
              <>
                <ol className={styles.timeline}>
                  {details.educations.map((item) => (
                    <li key={item.id} className={styles.timelineItem}>
                      <div className={styles.itemHead}>
                        <p className={styles.itemTitle}>{item.school}</p>
                        {formatPeriod(item) && <p className={styles.itemPeriod}>{formatPeriod(item)}</p>}
                      </div>
                      {(item.major || item.degree) && (
                        <p className={styles.itemSub}>{[item.degree, item.major].filter(Boolean).join(', ')}</p>
                      )}
                    </li>
                  ))}
                </ol>
                {EDIT_PARSED_LINK}
              </>
            )}
          </Panel>
        </div>

        {/* Thanh lưu dính đáy khung nội dung: Lưu luôn ở chỗ thấy được dù đang ở ô nào */}
        <div className={styles.saveBar}>
          {dirty && <span className={styles.saveNote}>Có thay đổi chưa lưu.</span>}
          <Button variant="secondary" onClick={resetForm} disabled={busy || !dirty}>
            Hủy
          </Button>
          <Button type="submit" loading={saving} disabled={Boolean(avatarBusy)}>
            {saving ? 'Đang lưu...' : 'Lưu thay đổi hồ sơ'}
          </Button>
        </div>
      </form>

      <Modal
        open={confirmDeleteAvatar}
        onClose={() => setConfirmDeleteAvatar(false)}
        title="Xóa ảnh đại diện?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDeleteAvatar(false)} disabled={avatarBusy === 'delete'}>
              Hủy
            </Button>
            <Button variant="danger" onClick={handleAvatarDelete} loading={avatarBusy === 'delete'}>
              {avatarBusy === 'delete' ? 'Đang xóa...' : 'Xóa ảnh'}
            </Button>
          </>
        }
      >
        <p className={styles.modalText}>Hồ sơ và CV xuất ra sẽ hiện chữ cái đầu của họ tên thay cho ảnh.</p>
      </Modal>
    </>
  )
}

export default Profile
