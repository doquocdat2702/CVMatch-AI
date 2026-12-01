import { useState } from 'react'
import { createRequirement, deleteRequirement, updateRequirement } from '../../api/job.api'
import { getErrorMessage } from '../../utils/apiError'
import { REQUIREMENT_TYPE_LABEL } from '../../utils/labels'
import Button from '../common/Button'
import Input from '../common/Input'
import Loading from '../common/Loading'
import Modal from '../common/Modal'
import Select from '../common/Select'
import Textarea from '../common/Textarea'
import styles from './RequirementPanel.module.css'

const TYPES = ['REQUIRED', 'PREFERRED', 'OPTIONAL']
const TYPE_OPTIONS = TYPES.map((type) => ({ value: type, label: REQUIREMENT_TYPE_LABEL[type] }))
const TYPE_CLASS = { REQUIRED: styles.required, PREFERRED: styles.preferred, OPTIONAL: styles.optional }

// Khớp kiểm tra của backend (job.requirement.service.js)
const MAX_MIN_YEARS = 50
const EMPTY_ADD_FORM = { rawText: '', normalizedName: '', type: 'REQUIRED', minYears: '' }
const ADD_FORM_ID = 'add-requirement-form'
const EDIT_FORM_ID = 'edit-requirement-form'

function validate(form, { withRawText }) {
  const errors = {}
  if (withRawText && !form.rawText.trim()) errors.rawText = 'Vui lòng nhập câu yêu cầu.'
  if (!form.normalizedName.trim()) errors.normalizedName = 'Vui lòng nhập tên yêu cầu.'
  if (form.minYears !== '') {
    const years = Number(form.minYears)
    if (!Number.isInteger(years) || years < 0 || years > MAX_MIN_YEARS) {
      errors.minYears = `Số năm phải là số nguyên từ 0 đến ${MAX_MIN_YEARS}.`
    }
  }
  return errors
}

const ICON_PROPS = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
}

function EditIcon() {
  return (
    <svg className={styles.icon} {...ICON_PROPS}>
      <path d="M10.5 2.5l3 3L5.5 13.5H2.5v-3z" />
      <path d="M9 4l3 3" />
    </svg>
  )
}

function DeleteIcon() {
  return (
    <svg className={styles.icon} {...ICON_PROPS}>
      <path d="M2.5 4h11" />
      <path d="M6 4V2.5h4V4" />
      <path d="M3.75 4l.75 9.5h7l.75-9.5" />
      <path d="M6.75 6.75v4M9.25 6.75v4" />
    </svg>
  )
}

// W10: cột phải của màn Tạo / Sửa tin: danh sách yêu cầu đã bóc tách từ mô tả công việc.
// Cùng thao tác với trang /requirements (ParsedJD, vẫn giữ): đổi loại lưu ngay khi chọn, sửa tên / số năm,
// xóa, thêm thủ công; cùng API, cùng quyền (backend kiểm người đăng tin). Phân tích mô tả nằm ở cột trái (JobForm).
// jobId null (đang tạo tin): chỉ hiện trạng thái rỗng, chưa có gì để sửa.
// notices do JobForm giữ để kết quả phân tích và kết quả thao tác trên dòng dùng chung một chỗ.
function RequirementPanel({ jobId, requirements, onChange, busy, unresolvedCount, notices, onNotices }) {
  const editable = Boolean(jobId)
  const [savingTypeId, setSavingTypeId] = useState(null)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Hộp thêm / sửa dùng chung form: editTarget null = thêm mới
  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState(EMPTY_ADD_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const disabled = busy || savingTypeId !== null

  // ===== Đổi loại: lưu ngay khi chọn (giữ hành vi của trang yêu cầu, T34) =====
  async function handleTypeChange(requirement, type) {
    if (type === requirement.type) return
    onNotices([])
    setSavingTypeId(requirement.id)
    try {
      const result = await updateRequirement(jobId, requirement.id, { type })
      onChange(requirements.map((item) => (item.id === requirement.id ? result.data : item)))
      onNotices([
        { type: 'success', text: `Đã đổi "${result.data.normalizedName}" thành ${REQUIREMENT_TYPE_LABEL[type]}.` },
      ])
    } catch (err) {
      // Ô chọn đọc giá trị từ props nên tự trở về loại cũ khi lưu lỗi
      onNotices([{ type: 'error', text: getErrorMessage(err, 'Chưa đổi được loại yêu cầu. Vui lòng thử lại.') }])
    } finally {
      setSavingTypeId(null)
    }
  }

  // ===== Xóa =====
  function openDelete(requirement) {
    onNotices([])
    setDeleteError('')
    setDeleteTarget(requirement)
  }

  function closeDelete() {
    if (!deleting) setDeleteTarget(null)
  }

  async function handleDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteRequirement(jobId, deleteTarget.id)
      onChange(requirements.filter((item) => item.id !== deleteTarget.id))
      onNotices([{ type: 'success', text: `Đã xóa yêu cầu "${deleteTarget.normalizedName}".` }])
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Chưa xóa được yêu cầu. Vui lòng thử lại.'))
    } finally {
      setDeleting(false)
    }
  }

  // ===== Thêm / sửa =====
  function openForm(requirement) {
    onNotices([])
    setEditTarget(requirement || null)
    setForm(
      requirement
        ? {
            rawText: requirement.rawText,
            normalizedName: requirement.normalizedName,
            type: requirement.type,
            minYears: requirement.minYears === null || requirement.minYears === undefined ? '' : String(requirement.minYears),
          }
        : EMPTY_ADD_FORM,
    )
    setFormErrors({})
    setFormError('')
    setFormOpen(true)
  }

  function closeForm() {
    if (!submitting) setFormOpen(false)
  }

  function handleFormChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setFormErrors((prev) => ({ ...prev, [name]: '' }))
  }

  async function handleFormSubmit(event) {
    event.preventDefault()
    setFormError('')
    const errors = validate(form, { withRawText: !editTarget })
    setFormErrors(errors)
    if (Object.keys(errors).length > 0) return

    const minYears = form.minYears === '' ? null : Number(form.minYears)
    setSubmitting(true)
    try {
      if (editTarget) {
        // API sửa yêu cầu nhận tên, loại, số năm (không sửa câu gốc); loại đổi ngay trên dòng
        const result = await updateRequirement(jobId, editTarget.id, {
          normalizedName: form.normalizedName.trim(),
          minYears,
        })
        onChange(requirements.map((item) => (item.id === editTarget.id ? result.data : item)))
        onNotices([{ type: 'success', text: `Đã lưu yêu cầu "${result.data.normalizedName}".` }])
      } else {
        const result = await createRequirement(jobId, {
          rawText: form.rawText.trim(),
          normalizedName: form.normalizedName.trim(),
          type: form.type,
          minYears,
        })
        onChange([...requirements, result.data])
        onNotices([{ type: 'success', text: `Đã thêm yêu cầu "${result.data.normalizedName}".` }])
      }
      setFormOpen(false)
    } catch (err) {
      setFormError(
        getErrorMessage(err, editTarget ? 'Chưa lưu được yêu cầu. Vui lòng thử lại.' : 'Chưa thêm được yêu cầu. Vui lòng thử lại.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const count = requirements.length
  const formId = editTarget ? EDIT_FORM_ID : ADD_FORM_ID

  let body
  if (busy) {
    body = <Loading text="Đang phân tích yêu cầu..." />
  } else if (count === 0) {
    body = (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Chưa có yêu cầu nào.</p>
        <p className={styles.emptyText}>Nhập mô tả công việc rồi bấm Phân tích mô tả thành yêu cầu.</p>
      </div>
    )
  } else {
    body = (
      <ul className={styles.list}>
        {requirements.map((requirement) => (
          <li key={requirement.id} className={styles.row}>
            {/* Nhãn loại là ô chọn dạng viên thuốc: đổi là lưu ngay */}
            <span className={`${styles.typeWrap} ${TYPE_CLASS[requirement.type] || styles.optional}`}>
              <select
                className={styles.typeSelect}
                aria-label={`Loại của yêu cầu ${requirement.normalizedName}`}
                value={requirement.type}
                onChange={(event) => handleTypeChange(requirement, event.target.value)}
                disabled={disabled}
              >
                {TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </span>
            {/* Câu gốc là nội dung chính; dòng nhỏ dưới là tên dùng để đối chiếu, để phân biệt nhiều yêu cầu
                tách từ cùng một câu (ví dụ "Thành thạo HTML, CSS, JavaScript" ra 3 yêu cầu) */}
            <div className={styles.main}>
              <p className={styles.raw}>{requirement.rawText}</p>
              <p className={styles.name}>Đối chiếu theo: {requirement.normalizedName}</p>
            </div>
            {requirement.minYears ? <span className={styles.years}>{requirement.minYears}+ năm</span> : null}
            <span className={styles.actions}>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => openForm(requirement)}
                disabled={disabled}
                aria-label={`Sửa yêu cầu ${requirement.normalizedName}`}
                title="Sửa"
              >
                <EditIcon />
              </button>
              <button
                type="button"
                className={`${styles.iconButton} ${styles.danger}`}
                onClick={() => openDelete(requirement)}
                disabled={disabled}
                aria-label={`Xóa yêu cầu ${requirement.normalizedName}`}
                title="Xóa"
              >
                <DeleteIcon />
              </button>
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className={styles.panel} aria-labelledby="requirement-panel-title">
      <div className={styles.head}>
        <div className={styles.headText}>
          <h2 id="requirement-panel-title" className={styles.title}>
            Danh sách yêu cầu đã bóc tách
          </h2>
          {count > 0 && !busy && (
            <p className={styles.sub}>Hệ thống đã tách {count} yêu cầu từ mô tả công việc.</p>
          )}
        </div>
        {editable && (
          <Button variant="secondary" size="sm" onClick={() => openForm(null)} disabled={disabled}>
            Thêm yêu cầu
          </Button>
        )}
      </div>

      {/* Chế độ rule: yêu cầu không có từ khóa bắt buộc / ưu tiên thì tạm để Ưu tiên */}
      {!busy && unresolvedCount > 0 && (
        <p className={styles.alertWarning} role="status">
          {unresolvedCount} yêu cầu chưa phân loại chắc chắn, đang để Ưu tiên. Vui lòng kiểm tra lại.
        </p>
      )}
      {notices.map((notice) => (
        <p
          key={notice.text}
          className={styles[`alert${notice.type[0].toUpperCase()}${notice.type.slice(1)}`]}
          role={notice.type === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      ))}

      {body}

      <Modal
        open={deleteTarget !== null}
        onClose={closeDelete}
        title="Xóa yêu cầu"
        footer={
          <>
            <Button variant="secondary" onClick={closeDelete} disabled={deleting}>
              Hủy
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              {deleting ? 'Đang xóa...' : 'Xóa'}
            </Button>
          </>
        }
      >
        <p className={styles.modalText}>
          Xóa yêu cầu "{deleteTarget ? deleteTarget.normalizedName : ''}"? Ứng viên sẽ không còn được đối chiếu theo
          yêu cầu này.
        </p>
        {deleteError && (
          <p className={styles.alertError} role="alert">
            {deleteError}
          </p>
        )}
      </Modal>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editTarget ? 'Sửa yêu cầu' : 'Thêm yêu cầu thủ công'}
        footer={
          <>
            <Button variant="secondary" onClick={closeForm} disabled={submitting}>
              Hủy
            </Button>
            {/* Nút ở chân Modal, ngoài thẻ form: gắn vào form bằng thuộc tính form */}
            <Button type="submit" form={formId} loading={submitting}>
              {submitting ? 'Đang lưu...' : editTarget ? 'Lưu' : 'Thêm'}
            </Button>
          </>
        }
      >
        <form id={formId} className={styles.form} onSubmit={handleFormSubmit} noValidate>
          {formError && (
            <p className={styles.alertError} role="alert">
              {formError}
            </p>
          )}
          {editTarget ? (
            <div className={styles.readonly}>
              <span className="label">Câu gốc trong mô tả</span>
              <p className={styles.modalText}>{editTarget.rawText}</p>
            </div>
          ) : (
            <Textarea
              label="Câu yêu cầu gốc"
              name="rawText"
              required
              rows={3}
              hint="Câu trong mô tả công việc hoặc câu tự viết, dùng làm dẫn chứng"
              value={form.rawText}
              onChange={handleFormChange}
              error={formErrors.rawText}
              disabled={submitting}
            />
          )}
          <Input
            label="Tên yêu cầu"
            name="normalizedName"
            required
            maxLength={255}
            hint="Tên ngắn để đối chiếu, ví dụ: Excel, Kế toán tổng hợp"
            value={form.normalizedName}
            onChange={handleFormChange}
            error={formErrors.normalizedName}
            disabled={submitting}
          />
          {!editTarget && (
            <Select
              label="Loại"
              name="type"
              options={TYPE_OPTIONS}
              value={form.type}
              onChange={handleFormChange}
              disabled={submitting}
            />
          )}
          <Input
            label="Số năm kinh nghiệm tối thiểu"
            name="minYears"
            type="number"
            min={0}
            max={MAX_MIN_YEARS}
            hint="Bỏ trống nếu không yêu cầu số năm"
            value={form.minYears}
            onChange={handleFormChange}
            error={formErrors.minYears}
            disabled={submitting}
          />
        </form>
      </Modal>
    </section>
  )
}

export default RequirementPanel
