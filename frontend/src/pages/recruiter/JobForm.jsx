import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { createJob, getJobDetail, parseJD, updateJob } from '../../api/job.api'
import { getMyRecruiterProfile } from '../../api/recruiter.api'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'
import Loading from '../../components/common/Loading'
import Modal from '../../components/common/Modal'
import Textarea from '../../components/common/Textarea'
import RequirementPanel from '../../components/job/RequirementPanel'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../utils/apiError'
import { ROLES } from '../../utils/roles'
import styles from './JobForm.module.css'

const EMPTY_FORM = { title: '', location: '', salary: '', description: '' }

// Mức lương (W5): chữ tự do, tối đa 100 ký tự như cột Job.salary; để trống được (thẻ tin hiện "Thỏa thuận")
const SALARY_MAX_LENGTH = 100

// JD mẫu theo đúng cách bộ phân tích đọc JD (requirement.extractor.js, requirement.classifier.js)
const JD_EXAMPLE = [
  'Mô tả công việc',
  '- Lập báo cáo tài chính định kỳ',
  'Yêu cầu công việc',
  '- Tối thiểu 2 năm kinh nghiệm kế toán tổng hợp',
  '- Thành thạo Excel, MISA',
  '- Ưu tiên ứng viên có chứng chỉ CPA',
  'Quyền lợi',
  '- Thưởng tháng 13, bảo hiểm đầy đủ',
].join('\n')

const PARSE_LABEL = 'Phân tích mô tả thành yêu cầu'

// Form tạo / sửa tin. jobId: không có = tạo mới; có = sửa (AppRouter gắn key theo jobId
// để mỗi tin là một lần mount mới, không lẫn state của tin trước)
// Dùng lại cho admin ở /admin/jobs/:id/edit (QA3): admin sửa được mọi tin nên bỏ bước kiểm người đăng.
// Admin không có route tạo tin.
// W10: hai cột từ 1280px: trái là form tin + nút phân tích, phải là danh sách yêu cầu đã bóc tách
// (RequirementPanel: đổi loại / sửa / xóa / thêm ngay tại đây). Trang /requirements (ParsedJD) vẫn giữ.
function JobForm({ jobId }) {
  const isEdit = Boolean(jobId)
  const { role } = useAuth()
  const isAdmin = role === ROLES.ADMIN
  const basePath = isAdmin ? '/admin/jobs' : '/recruiter/jobs'
  const navigate = useNavigate()
  const location = useLocation()
  // Vừa tạo tin xong (trang tạo chuyển sang đây kèm state.created): báo đã tạo.
  // state.autoParse (W10): tạo tin bằng nút Phân tích thì phân tích luôn, không hỏi lại
  const justCreated = Boolean(location.state && location.state.created)
  const [autoParse, setAutoParse] = useState(Boolean(location.state && location.state.autoParse))

  // Chế độ sửa: tải tin, kiểm tra quyền sửa
  const [loading, setLoading] = useState(isEdit)
  const [loadError, setLoadError] = useState('')
  const [forbidden, setForbidden] = useState(false)
  const [savedJob, setSavedJob] = useState(null)
  const [requirements, setRequirements] = useState([])

  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState(justCreated ? 'Đã tạo tin tuyển dụng.' : '')

  // Hộp thoại: 'created' (vừa tạo, hỏi phân tích) | 'changed' (vừa sửa JD) | 'overwrite' (phân tích đè yêu cầu đang có)
  const [askParse, setAskParse] = useState(justCreated && !autoParse ? 'created' : null)
  // JD đã đổi sau lần phân tích gần nhất: nhắc cho tới khi phân tích lại
  const [needsReparse, setNeedsReparse] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [unresolvedCount, setUnresolvedCount] = useState(0)
  // Thông báo ở cột phải (kết quả phân tích, đổi loại, sửa, xóa, thêm): { type, text }
  const [panelNotices, setPanelNotices] = useState([])

  // Xóa state.created khỏi lịch sử để tải lại trang không hỏi lại
  useEffect(() => {
    if (location.state && location.state.created) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    if (!isEdit) return undefined
    let ignore = false
    Promise.all([getJobDetail(jobId), isAdmin ? null : getMyRecruiterProfile()])
      .then(([jobResult, profileResult]) => {
        if (ignore) return
        const job = jobResult.data
        // HR xem chung, sửa riêng: tin của đồng nghiệp không mở form (backend cũng chặn khi lưu). Admin sửa mọi tin
        if (profileResult && job.recruiterProfileId !== profileResult.data.id) {
          setForbidden(true)
          return
        }
        setSavedJob(job)
        setForm({ title: job.title, location: job.location || '', salary: job.salary || '', description: job.description })
        setRequirements(job.requirements || [])
      })
      .catch((err) => {
        if (!ignore) setLoadError(getErrorMessage(err, 'Không tải được tin tuyển dụng.'))
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [isEdit, isAdmin, jobId])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => ({ ...prev, [name]: '' }))
  }

  // Kiểm form và trả payload; sai thì hiện lỗi dưới ô và trả null
  function readPayload() {
    const payload = {
      title: form.title.trim(),
      location: form.location.trim(),
      salary: form.salary.trim(),
      description: form.description.trim(),
    }
    const errors = {}
    if (!payload.title) errors.title = 'Vui lòng nhập tiêu đề tin tuyển dụng.'
    if (!payload.description) errors.description = 'Vui lòng nhập mô tả công việc.'
    setFieldErrors(errors)
    return Object.keys(errors).length > 0 ? null : payload
  }

  // Tạo tin rồi sang trang sửa của tin vừa tạo (bấm Lưu lần nữa là cập nhật, không tạo tin trùng).
  // thenParse: bấm "Phân tích mô tả thành yêu cầu" khi chưa có tin thì tạo tin trước, trang sửa phân tích luôn
  async function create(payload, thenParse) {
    setSaving(true)
    try {
      const result = await createJob(payload)
      navigate(`/recruiter/jobs/${result.data.id}/edit`, {
        replace: true,
        state: { created: true, autoParse: thenParse },
      })
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Chưa lưu được tin tuyển dụng. Vui lòng thử lại.'))
      setSaving(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaveError('')
    setNotice('')
    const payload = readPayload()
    if (!payload) return

    if (!isEdit) {
      await create(payload, false)
      return
    }
    setSaving(true)
    try {
      const result = await updateJob(jobId, payload)
      setSavedJob((prev) => ({ ...prev, ...result.data }))
      setNotice('Đã lưu thay đổi.')
      // JD đổi thì yêu cầu cũ không còn khớp: hỏi phân tích lại
      if (result.data.requireReparse) {
        setNeedsReparse(true)
        setUnresolvedCount(0)
        setAskParse('changed')
      }
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Chưa lưu được tin tuyển dụng. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleParse() {
    setAskParse(null)
    setPanelNotices([])
    setUnresolvedCount(0)
    setParsing(true)
    try {
      // Phân tích JD đã lưu, ghi đè toàn bộ yêu cầu cũ
      const result = await parseJD(jobId)
      const { requirements: list, mode, unresolvedCount: unresolved } = result.data
      setRequirements(list)
      setNeedsReparse(false)
      // Chế độ rule: yêu cầu không có từ khóa bắt buộc / ưu tiên thì tạm để Ưu tiên (cảnh báo vàng ở cột phải)
      setUnresolvedCount(mode === 'rule' ? unresolved : 0)
      if (list.length === 0) {
        setPanelNotices([
          {
            type: 'warning',
            text: 'Chưa tách được yêu cầu nào. Kiểm tra mô tả công việc có mục "Yêu cầu công việc" và mỗi yêu cầu một dòng.',
          },
        ])
      }
    } catch (err) {
      setPanelNotices([{ type: 'error', text: getErrorMessage(err, 'Chưa phân tích được yêu cầu. Vui lòng thử lại.') }])
    } finally {
      setParsing(false)
    }
  }

  // Tin vừa tạo bằng nút Phân tích: tải xong thì phân tích một lần
  useEffect(() => {
    if (!autoParse || loading || !savedJob) return
    setAutoParse(false)
    handleParse()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoParse, loading, savedJob])

  function handleParseClick() {
    setNotice('')
    if (!isEdit) {
      setSaveError('')
      const payload = readPayload()
      if (payload) create(payload, true)
      return
    }
    // Đã có yêu cầu (có thể đã sửa tay): hỏi trước khi thay toàn bộ
    if (requirements.length > 0) {
      setAskParse('overwrite')
      return
    }
    handleParse()
  }

  const pageTitle = isEdit ? 'Sửa tin tuyển dụng' : 'Tạo tin tuyển dụng'

  if (loading) {
    return <Loading text="Đang tải tin tuyển dụng..." />
  }

  if (loadError || forbidden) {
    return (
      <>
        <h1>{pageTitle}</h1>
        <p className={styles.alertError} role="alert">
          {forbidden ? 'Chỉ người đăng tin mới sửa được tin tuyển dụng này.' : loadError}
        </p>
      </>
    )
  }

  // Ô JD đang khác JD đã lưu: phải lưu trước rồi mới phân tích (backend phân tích JD đã lưu)
  const jdDirty = isEdit && savedJob && form.description.trim() !== savedJob.description

  let parseHint = null
  if (!isEdit) parseHint = 'Tin được tạo trước, sau đó hệ thống tách yêu cầu từ mô tả.'
  else if (jdDirty) parseHint = 'Lưu thay đổi mô tả công việc trước khi phân tích.'

  const modalCopy = {
    created: {
      title: 'Phân tích yêu cầu ngay?',
      text: 'Đã tạo tin tuyển dụng. Phân tích yêu cầu để đối chiếu với hồ sơ ứng viên.',
      confirm: 'Phân tích ngay',
    },
    changed: {
      title: 'Phân tích lại yêu cầu?',
      text: 'Mô tả công việc vừa thay đổi nên yêu cầu cũ không còn khớp. Phân tích lại sẽ thay toàn bộ yêu cầu cũ.',
      confirm: 'Phân tích ngay',
    },
    overwrite: {
      title: 'Phân tích lại yêu cầu?',
      text: `Phân tích lại sẽ thay toàn bộ ${requirements.length} yêu cầu hiện tại, kể cả các yêu cầu đã sửa tay. Thao tác này không hoàn tác được.`,
      confirm: 'Phân tích lại',
    },
  }[askParse || 'created']

  return (
    <>
      <div className={styles.titleRow}>
        <h1 className={styles.pageTitle}>{pageTitle}</h1>
        {savedJob && !savedJob.isOpen && <Badge status="CLOSED">Đã đóng</Badge>}
      </div>

      {notice && (
        <p className={styles.alertSuccess} role="status">
          {notice}
        </p>
      )}

      <div className={styles.split}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {saveError && (
            <p className={styles.alertError} role="alert">
              {saveError}
            </p>
          )}
          <Input
            label="Tiêu đề tin"
            name="title"
            required
            maxLength={255}
            value={form.title}
            onChange={handleChange}
            error={fieldErrors.title}
            disabled={saving}
          />
          <Input
            label="Mức lương"
            name="salary"
            maxLength={SALARY_MAX_LENGTH}
            placeholder="Ví dụ: 15 - 25 triệu, hoặc Thỏa thuận"
            hint="Để trống thì tin hiện “Thỏa thuận”."
            value={form.salary}
            onChange={handleChange}
            error={fieldErrors.salary}
            disabled={saving}
          />
          <Input
            label="Địa điểm làm việc"
            name="location"
            maxLength={255}
            hint="Ví dụ: Hà Nội"
            value={form.location}
            onChange={handleChange}
            disabled={saving}
          />
          <Textarea
            label="Mô tả công việc"
            name="description"
            required
            rows={18}
            hint="Viết theo gợi ý bên dưới để tách yêu cầu chính xác hơn."
            value={form.description}
            onChange={handleChange}
            error={fieldErrors.description}
            disabled={saving}
          />

          <div className={styles.parseBlock}>
            <Button
              type="button"
              variant="secondary"
              onClick={handleParseClick}
              loading={parsing}
              disabled={saving || jdDirty}
            >
              {parsing ? 'Đang phân tích...' : PARSE_LABEL}
            </Button>
            {parseHint && <p className={styles.muted}>{parseHint}</p>}
          </div>
          {needsReparse && (
            <p className={styles.alertWarning} role="status">
              Mô tả công việc đã thay đổi sau lần phân tích gần nhất. Vui lòng phân tích lại yêu cầu.
            </p>
          )}

          {/* Gợi ý viết JD (trước W10 là cột bên phải), thu gọn để cột trái không quá dài */}
          <details className={styles.tips}>
            <summary className={styles.tipsTitle}>Gợi ý cách viết mô tả công việc</summary>
            <ul className={styles.tipsList}>
              <li>Có mục "Yêu cầu công việc" hoặc "Yêu cầu:". Mục "Quyền lợi", "Phúc lợi" không được phân tích.</li>
              <li>Mỗi yêu cầu một dòng, bắt đầu bằng dấu "-" hoặc "•".</li>
              <li>Yêu cầu bắt buộc: dùng "Tối thiểu", "Bắt buộc", "Thành thạo", "Phải có".</li>
              <li>Yêu cầu ưu tiên: dùng "Ưu tiên", "là lợi thế", "Biết thêm".</li>
              <li>Ghi rõ số năm: "Tối thiểu 2 năm kinh nghiệm kế toán tổng hợp".</li>
            </ul>
            <p className={styles.tipsLabel}>Ví dụ</p>
            <pre className={styles.example}>{JD_EXAMPLE}</pre>
          </details>

          <div className={styles.actions}>
            <Button type="submit" loading={saving}>
              {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo tin'}
            </Button>
            <Link className={styles.secondaryLink} to={basePath}>
              Hủy
            </Link>
          </div>
        </form>

        <RequirementPanel
          jobId={isEdit ? jobId : null}
          requirements={requirements}
          onChange={setRequirements}
          busy={parsing}
          unresolvedCount={unresolvedCount}
          notices={panelNotices}
          onNotices={setPanelNotices}
        />
      </div>

      <Modal
        open={askParse !== null}
        onClose={() => setAskParse(null)}
        title={modalCopy.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAskParse(null)}>
              {askParse === 'overwrite' ? 'Hủy' : 'Để sau'}
            </Button>
            <Button variant={askParse === 'overwrite' ? 'danger' : 'primary'} onClick={handleParse}>
              {modalCopy.confirm}
            </Button>
          </>
        }
      >
        <p className={styles.modalText}>{modalCopy.text}</p>
      </Modal>
    </>
  )
}

export default JobForm
