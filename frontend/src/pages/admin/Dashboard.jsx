import { useEffect, useState } from 'react'
import { getAdminDashboard } from '../../api/admin.api'
import Button from '../../components/common/Button'
import Loading from '../../components/common/Loading'
import BarChart from '../../components/dashboard/BarChart'
import { getErrorMessage } from '../../utils/apiError'
import { formatNumber } from '../../utils/format'
import { CV_STATUS_LABEL } from '../../utils/labels'
import { ROLE_LABEL } from '../../utils/roles'
import styles from './Dashboard.module.css'

// "2026-10" -> "10/2026". Tách chuỗi, không qua Date để không lệch tháng theo múi giờ
function monthLabel(value) {
  const [year, month] = value.split('-')
  return `${month}/${year}`
}

function countOf(items, status) {
  const found = items.find((item) => item.status === status)
  return found ? found.count : 0
}

// Thứ tự vai trò trong thẻ Tổng tài khoản và bảng Tài khoản theo vai trò
const ROLE_ORDER = ['CANDIDATE', 'RECRUITER', 'ADMIN']

function countRole(items, role) {
  const found = items.find((item) => item.role === role)
  return found ? found.count : 0
}

// Thẻ chỉ số của tầng 1: nhãn, con số lớn (null = "Chưa có dữ liệu"), phần dưới tùy thẻ (thanh, chú giải, dòng phụ)
function KpiCard({ label, value, children }) {
  return (
    <div className={styles.kpi}>
      <p className={styles.kpiLabel}>{label}</p>
      {value === null ? <p className={styles.kpiEmpty}>Chưa có dữ liệu</p> : <p className={styles.kpiValue}>{value}</p>}
      {children}
    </div>
  )
}

// Thanh tiến độ ngang (chỉ để nhìn, con số đã có ở dòng chữ đi kèm)
function ProgressBar({ percent }) {
  const width = Math.min(Math.max(Number(percent) || 0, 0), 100)
  return (
    <div className={styles.progress} aria-hidden="true">
      <div className={styles.progressFill} style={{ width: `${width}%` }} />
    </div>
  )
}

// Trang Tổng quan của quản trị viên (trang mặc định sau khi đăng nhập). Không tự làm mới số liệu.
// Bố cục (theo yêu cầu chủ dự án): tầng 1 bốn thẻ chỉ số, tầng 2 biểu đồ người dùng mới (2/3) + bảng tài khoản theo
// vai trò (1/3), tầng 3 biểu đồ CV theo trạng thái. Cùng một API G6, không thêm số liệu mới
function AdminDashboard() {
  // Kết quả gắn với khóa của lần gọi: khóa khác khóa hiện tại nghĩa là đang tải
  const [result, setResult] = useState({ key: null, data: null, error: '' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    getAdminDashboard()
      .then((response) => {
        if (!ignore) setResult({ key: reloadKey, data: response.data, error: '' })
      })
      .catch((err) => {
        if (!ignore) setResult({ key: reloadKey, data: null, error: getErrorMessage(err, 'Không tải được số liệu.') })
      })
    return () => {
      ignore = true
    }
  }, [reloadKey])

  let content
  if (result.key !== reloadKey) {
    content = <Loading text="Đang tải số liệu..." />
  } else if (result.error) {
    content = (
      <>
        <p className={styles.alertError} role="alert">
          {result.error}
        </p>
        <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
          Thử lại
        </Button>
      </>
    )
  } else {
    const data = result.data

    // Tỷ lệ thành công = COMPLETED / (COMPLETED + FAILED). Chưa có CV nào xử lý xong thì backend trả 0,
    // hiện "Chưa có dữ liệu" thay vì 0% để không hiểu nhầm là toàn bộ thất bại
    const completed = countOf(data.cvByStatus, 'COMPLETED')
    const finished = completed + countOf(data.cvByStatus, 'FAILED')

    const newUsers = data.newUsersByMonth.map(({ month, count }) => ({
      key: month,
      label: monthLabel(month),
      tooltip: `Tháng ${monthLabel(month)}`,
      value: count,
    }))
    const cvs = data.cvByStatus.map(({ status, count }) => ({
      key: status,
      label: CV_STATUS_LABEL[status] || status,
      value: count,
    }))

    // Tổng tài khoản và phân bổ theo vai trò (thanh xếp chồng, chú giải kèm số nên không phụ thuộc màu)
    const roleCounts = ROLE_ORDER.map((role) => ({ role, count: countRole(data.usersByRole, role) }))
    const totalUsers = roleCounts.reduce((sum, item) => sum + item.count, 0)
    const openShare = data.jobs.total > 0 ? (data.jobs.open / data.jobs.total) * 100 : 0
    const successPercent = data.cvSuccessRate * 100

    content = (
      <>
        {/* Tầng 1: 4 thẻ chỉ số cốt lõi, một hàng 4 cột đều nhau (hẹp thì 2 cột rồi 1 cột) */}
        <section className={styles.kpis} aria-label="Chỉ số chính">
          <KpiCard label="Tổng tài khoản" value={formatNumber(totalUsers)}>
            <div className={styles.stackBar} aria-hidden="true">
              {roleCounts.map(({ role, count }) =>
                count > 0 ? (
                  <span
                    key={role}
                    className={`${styles.stackPart} ${styles[`role_${role}`]}`}
                    style={{ flexGrow: count }}
                  />
                ) : null,
              )}
            </div>
            <ul className={styles.legend}>
              {roleCounts.map(({ role, count }) => (
                <li key={role} className={styles.legendItem}>
                  <span className={`${styles.legendDot} ${styles[`role_${role}`]}`} aria-hidden="true" />
                  {ROLE_LABEL[role] || role}: {formatNumber(count)}
                </li>
              ))}
            </ul>
          </KpiCard>

          <KpiCard label="Tin tuyển dụng" value={formatNumber(data.jobs.total)}>
            <ProgressBar percent={openShare} />
            <p className={styles.kpiHint}>{formatNumber(data.jobs.open)} tin đang mở</p>
          </KpiCard>

          <KpiCard label="Đơn ứng tuyển" value={formatNumber(data.applications.total)}>
            <p className={styles.kpiHint}>Tính cả đơn đã có kết quả</p>
          </KpiCard>

          {/* Chưa có CV nào xử lý xong: hiện "Chưa có dữ liệu" thay vì 0% để không hiểu nhầm là toàn bộ thất bại */}
          <KpiCard
            label="Tỉ lệ phân tích CV thành công"
            value={finished === 0 ? null : `${formatNumber(successPercent)}%`}
          >
            <ProgressBar percent={finished === 0 ? 0 : successPercent} />
            <p className={styles.kpiHint}>
              {finished === 0
                ? 'Chưa có CV nào phân tích xong'
                : `${formatNumber(completed)}/${formatNumber(finished)} CV thành công, không tính CV đang chờ`}
            </p>
          </KpiCard>
        </section>

        {/* Tầng 2: biểu đồ người dùng mới (2/3) + bảng tài khoản theo vai trò (1/3) */}
        <div className={styles.split}>
          <section className={styles.chartSection}>
            <h2>Người dùng mới theo tháng</h2>
            <p className={styles.sub}>6 tháng gần nhất, tính cả tháng này.</p>
            <BarChart
              title="Người dùng mới theo tháng, 6 tháng gần nhất"
              data={newUsers}
              xLabel="Tháng"
              yLabel="Số tài khoản"
            />
          </section>

          <section className={styles.chartSection} aria-labelledby="dashboard-roles">
            <h2 id="dashboard-roles">Tài khoản theo vai trò</h2>
            <dl className={styles.roleTable}>
              {roleCounts.map(({ role, count }) => (
                <div key={role} className={styles.roleRow}>
                  <dt className={styles.roleName}>
                    <span className={`${styles.legendDot} ${styles[`role_${role}`]}`} aria-hidden="true" />
                    {ROLE_LABEL[role] || role}
                  </dt>
                  <dd className={styles.roleCount}>{formatNumber(count)}</dd>
                </div>
              ))}
              <div className={`${styles.roleRow} ${styles.roleRowLocked}`}>
                <dt className={styles.roleName}>
                  Tài khoản bị khóa
                  <span className={styles.roleNote}>Tính cả 3 vai trò</span>
                </dt>
                <dd className={styles.roleCount}>{formatNumber(data.lockedUsers)}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Tầng 3: giữ biểu đồ CV theo trạng thái đã có (không bớt số liệu) */}
        <section className={styles.chartSection}>
          <h2>CV theo trạng thái</h2>
          <p className={styles.sub}>Toàn bộ CV ứng viên đã tải lên.</p>
          <BarChart title="CV theo trạng thái" data={cvs} xLabel="Trạng thái" yLabel="Số CV" />
        </section>
      </>
    )
  }

  return (
    <>
      <h1>Tổng quan</h1>
      <p className={styles.intro}>Số liệu toàn hệ thống: tài khoản, tuyển dụng và phân tích CV.</p>
      {content}
    </>
  )
}

export default AdminDashboard
