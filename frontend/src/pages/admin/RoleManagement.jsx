import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getUsers, updateUserRole } from '../../api/admin.api'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'
import Loading from '../../components/common/Loading'
import Pagination from '../../components/common/Pagination'
import Select from '../../components/common/Select'
import Table from '../../components/common/Table'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../utils/apiError'
import { ROLES, ROLE_LABEL } from '../../utils/roles'
import { getInitials } from '../../utils/initials'
import styles from './RoleManagement.module.css'

const PAGE_SIZE = 10

const ROLE_VALUES = Object.values(ROLES)

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả vai trò' },
  ...ROLE_VALUES.map((role) => ({ value: role, label: ROLE_LABEL[role] })),
]

// Backend không cho nâng tài khoản lên ADMIN: chỉ đổi sang 2 vai trò này
const ASSIGNABLE_ROLES = [ROLES.RECRUITER, ROLES.CANDIDATE]

function roleLabel(role) {
  return ROLE_LABEL[role] || role
}

// Phân quyền: chọn tài khoản trong bảng, chọn vai trò mới, xác nhận rồi mới lưu.
// Vai trò lọc, email tìm kiếm và trang nằm trên URL (?role=&email=&page=) như trang Tài khoản.
function RoleManagement() {
  const { user: currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const paramRole = searchParams.get('role')
  const roleFilter = ROLE_VALUES.includes(paramRole) ? paramRole : ''
  const emailFilter = (searchParams.get('email') || '').trim()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  // Kết quả gắn với khóa của lần gọi: khóa khác khóa hiện tại nghĩa là đang tải
  const [result, setResult] = useState({ key: null, data: null, error: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const requestKey = `${roleFilter}|${emailFilter}|${page}|${reloadKey}`

  // { type: 'success' | 'error', text }
  const [notice, setNotice] = useState(null)
  // Chờ xác nhận: { user, role } với role là vai trò mới
  const [confirm, setConfirm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirmError, setConfirmError] = useState('')

  useEffect(() => {
    let ignore = false
    getUsers({ role: roleFilter || undefined, email: emailFilter || undefined, page, limit: PAGE_SIZE })
      .then((response) => {
        if (!ignore) setResult({ key: requestKey, data: response.data, error: '' })
      })
      .catch((err) => {
        if (!ignore) {
          setResult({ key: requestKey, data: null, error: getErrorMessage(err, 'Không tải được danh sách tài khoản.') })
        }
      })
    return () => {
      ignore = true
    }
  }, [roleFilter, emailFilter, page, requestKey])

  // changes: { role, email, page } ghi đè lên giá trị hiện tại; đổi bộ lọc thì truyền page: '' để về trang 1
  function updateParams(changes) {
    const next = { role: roleFilter, email: emailFilter, page: page > 1 ? String(page) : '', ...changes }
    setNotice(null)
    setSearchParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)))
  }

  function handleSearch(event) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get('email') || '').trim()
    updateParams({ email, page: '' })
  }

  function handlePageChange(nextPage) {
    updateParams({ page: nextPage > 1 ? String(nextPage) : '' })
    window.scrollTo(0, 0)
  }

  // Lấy lại trang hiện tại sau khi đổi (kể cả khi lỗi) để luôn khớp với backend.
  // Đang lọc theo vai trò cũ thì tài khoản vừa đổi sẽ rời khỏi danh sách, đó là đúng.
  async function refreshList() {
    try {
      const response = await getUsers({
        role: roleFilter || undefined,
        email: emailFilter || undefined,
        page,
        limit: PAGE_SIZE,
      })
      setResult({ key: requestKey, data: response.data, error: '' })
    } catch {
      // Giữ danh sách đang hiện, lần tải trang sau sẽ lấy lại
    }
  }

  function handleRoleSelect(user, role) {
    if (!role) return
    setNotice(null)
    setConfirmError('')
    setConfirm({ user, role })
  }

  function closeConfirm() {
    if (!saving) setConfirm(null)
  }

  // Thanh xác nhận: focus vào nút Lưu khi mở, Esc để hủy (như hộp thoại cũ)
  const saveButtonRef = useRef(null)
  useEffect(() => {
    if (!confirm) return undefined
    if (saveButtonRef.current) saveButtonRef.current.focus()
    function handleKeyDown(event) {
      if (event.key === 'Escape') closeConfirm()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
    // closeConfirm đọc saving mới nhất qua closure của lần render này; chỉ cần gắn lại khi thanh mở / đóng
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirm])

  async function handleSave() {
    const { user, role } = confirm
    setSaving(true)
    setConfirmError('')
    try {
      const response = await updateUserRole(user.id, role)
      setNotice({
        type: 'success',
        text: `Đã đổi vai trò của ${user.email} từ "${roleLabel(response.data.previousRole)}" sang "${roleLabel(response.data.role)}".`,
      })
      setConfirm(null)
    } catch (err) {
      // Vd tài khoản vừa được đổi ở nơi khác nên đã có vai trò này: giữ hộp, hiện câu của API
      setConfirmError(getErrorMessage(err, 'Chưa đổi được vai trò. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
      await refreshList()
    }
  }

  const columns = [
    {
      key: 'email',
      title: 'Tài khoản',
      render: (user) => (
        // Avatar chữ cái đầu như trang Tài khoản người dùng (chỉ trang trí)
        <div className={styles.accountRow}>
          <span className={styles.avatar} aria-hidden="true">
            {getInitials(user.fullName, user.email)}
          </span>
          <div className={styles.account}>
            <span className={styles.email}>{user.email}</span>
            {user.fullName && <span className={styles.muted}>{user.fullName}</span>}
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      title: 'Vai trò hiện tại',
      render: (user) => (
        <div className={styles.roleCell}>
          <Badge status={user.role}>{roleLabel(user.role)}</Badge>
          {/* Tài khoản bị khóa vẫn đổi được vai trò, chỉ nhắc để admin biết */}
          {!user.isActive && <Badge status="LOCKED">Đã khóa</Badge>}
        </div>
      ),
    },
    {
      key: 'changeRole',
      title: 'Đổi vai trò',
      render: (user) => {
        // Backend chặn admin tự đổi vai trò của chính mình
        if (currentUser && user.id === currentUser.id) {
          return <span className={styles.selfTag}>Tài khoản đang đăng nhập</span>
        }
        // value luôn rỗng: vai trò thật ở cột bên cạnh, ô chọn chỉ để chọn vai trò mới rồi hỏi xác nhận
        return (
          <Select
            aria-label={`Đổi vai trò của ${user.email}`}
            placeholder="Đổi sang..."
            options={ASSIGNABLE_ROLES.filter((role) => role !== user.role).map((role) => ({
              value: role,
              label: roleLabel(role),
            }))}
            value=""
            onChange={(event) => handleRoleSelect(user, event.target.value)}
            disabled={saving}
            className={styles.roleSelect}
          />
        )
      },
    },
  ]

  // Bộ lọc có sẵn (vai trò, email); W9B đặt vào thanh công cụ ngay trên bảng khi danh sách đã tải.
  // key theo email trên URL: bấm Back / Forward thì ô tìm kiếm hiện lại đúng email đang lọc
  const filtersForm = (
    <form key={emailFilter} className={styles.filters} onSubmit={handleSearch} role="search">
      <Select
        label="Vai trò"
        name="role"
        options={ROLE_FILTER_OPTIONS}
        value={roleFilter}
        onChange={(event) => updateParams({ role: event.target.value, page: '' })}
      />
      <Input
        label="Tìm theo email"
        name="email"
        type="search"
        defaultValue={emailFilter}
        placeholder="Nhập một phần email"
        maxLength={191}
      />
      <div className={styles.filterActions}>
        <Button type="submit" variant="secondary">
          Tìm
        </Button>
        {emailFilter && (
          <Button variant="ghost" onClick={() => updateParams({ email: '', page: '' })}>
            Bỏ tìm kiếm
          </Button>
        )}
      </div>
    </form>
  )
  let listReady = false
  let list
  if (result.key !== requestKey) {
    list = <Loading text="Đang tải danh sách tài khoản..." />
  } else if (result.error) {
    list = (
      <>
        <p className={styles.alertError} role="alert">
          {result.error}
        </p>
        <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
          Thử lại
        </Button>
      </>
    )
  } else if (result.data.items.length === 0 && page > 1) {
    // Số trang trên URL vượt quá số trang thật (vd ?page=99), hoặc tài khoản cuối của trang vừa đổi vai trò
    list = (
      <p className={styles.emptyText}>
        Trang này không có tài khoản nào.{' '}
        <Button variant="ghost" size="sm" onClick={() => handlePageChange(1)}>
          Về trang đầu
        </Button>
      </p>
    )
  } else {
    const filtered = roleFilter || emailFilter
    listReady = true
    const total = result.data.pagination.total
    list = (
      <>
        <Table
          panel
          columns={columns}
          data={result.data.items}
          toolbar={filtersForm}
          summary={total > 0 ? `Hiển thị ${result.data.items.length} trong ${total}` : null}
          empty={
            filtered
              ? {
                  title: 'Không có tài khoản nào khớp bộ lọc.',
                  text: 'Thử bỏ lọc vai trò hoặc tìm bằng một phần khác của email.',
                  action: (
                    <Button variant="secondary" size="sm" onClick={() => updateParams({ role: '', email: '', page: '' })}>
                      Bỏ lọc
                    </Button>
                  ),
                }
              : {
                  title: 'Chưa có tài khoản nào để phân quyền.',
                  text: 'Tài khoản nhà tuyển dụng và ứng viên sẽ hiện ở đây.',
                }
          }
        />
        <div className={styles.pagination}>
          <Pagination page={page} totalPages={result.data.pagination.totalPages} onChange={handlePageChange} />
        </div>
      </>
    )
  }

  return (
    <>
      <h1>Phân quyền</h1>
      <p className={styles.intro}>
        Chọn vai trò mới cho tài khoản rồi xác nhận để lưu. Chỉ đổi qua lại giữa Nhà tuyển dụng và Ứng viên.
      </p>

      {/* W9B: danh sách tải xong thì bộ lọc nằm trong thanh công cụ của bảng; đang tải / lỗi thì đứng riêng ở đây */}
      {!listReady && filtersForm}

      {notice && (
        <p
          className={notice.type === 'error' ? styles.alertError : styles.alertSuccess}
          role={notice.type === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      )}

      {list}

      {/* Thanh xác nhận (thay hộp thoại): trượt lên từ đáy khi chọn vai trò mới, dính đáy màn hình để vẫn thấy bảng.
          Cùng nội dung và hai nút như hộp cũ; Esc = Hủy; mở ra thì focus vào nút Lưu thay đổi */}
      {confirm && (
        <section className={styles.confirmBar} aria-labelledby="role-confirm-title">
          <div className={styles.confirmText}>
            <p id="role-confirm-title" className={styles.confirmTitle}>
              Đổi vai trò của <strong>{confirm.user.email}</strong> từ "{roleLabel(confirm.user.role)}" sang "
              {roleLabel(confirm.role)}"?
            </p>
            <ul className={styles.consequences}>
              <li>Thay đổi có hiệu lực ngay. Người dùng tải lại trang hoặc đăng nhập lại để thấy menu mới.</li>
              <li>
                {confirm.role === ROLES.RECRUITER
                  ? 'Nếu tài khoản chưa có thông tin nhà tuyển dụng, thông tin tối thiểu sẽ được tạo và gán vào công ty.'
                  : 'Nếu tài khoản chưa có hồ sơ ứng viên, hồ sơ tối thiểu sẽ được tạo.'}
              </li>
              <li>Hồ sơ, CV, tin tuyển dụng và đơn ứng tuyển cũ của tài khoản được giữ nguyên.</li>
            </ul>
            {confirmError && (
              <p className={styles.alertError} role="alert">
                {confirmError}
              </p>
            )}
          </div>
          <div className={styles.confirmActions}>
            <Button variant="secondary" onClick={closeConfirm} disabled={saving}>
              Hủy
            </Button>
            <Button ref={saveButtonRef} onClick={handleSave} loading={saving}>
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </section>
      )}
    </>
  )
}

export default RoleManagement
