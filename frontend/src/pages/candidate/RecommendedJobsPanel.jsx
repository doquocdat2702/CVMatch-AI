import { Link } from 'react-router-dom'
import Button from '../../components/common/Button'
import Pagination from '../../components/common/Pagination'
import JobCard from '../../components/job/JobCard'
import JobCardList from '../../components/job/JobCardList'
import JobCardSkeleton from '../../components/job/JobCardSkeleton'
import { CARD_PAGE_SIZE, paginate } from '../../utils/pagination'
import styles from './RecommendedJobsPanel.module.css'

// Nội dung tab "Gợi ý theo CV của bạn" trong trang Việc làm (T35d, trước là trang /candidate/recommended-jobs).
// JobBoard gọi API GET /matching/recommended-jobs (để tab hiện được số tin) rồi truyền kết quả xuống:
//   data: { items, note, message?, details } | null, loading, error, onRetry (note không hiện cho ứng viên, T35j)
//   details: Map mã tin -> tin của GET /jobs (W11, JobBoard ghép) để thẻ có mức lương, kỹ năng, mô tả, ngày đăng
//   page, onPageChange: phân trang phía client (D1), API trả cả danh sách đã xếp theo coverage
//   appliedJobIds: Set mã tin đã nộp đơn (JobBoard lấy một lần) để gắn nhãn "Đã ứng tuyển" (T35f)
// W11: dùng đúng JobCard của tab Tất cả, thêm dòng "x/y yêu cầu có bằng chứng" + CoverageBar nhỏ (không điểm, không
// tô màu xếp hạng). Bấm thẻ vẫn mở trang chi tiết đối chiếu như trước
function RecommendedJobsPanel({ data, loading, error, onRetry, page = 1, onPageChange, appliedJobIds }) {
  if (loading || (!error && !data)) {
    return <JobCardSkeleton count={4} text="Đang đối chiếu hồ sơ với các tin tuyển dụng..." />
  }

  if (error) {
    return (
      <div className={styles.state}>
        <p className={styles.alertError} role="alert">
          {error}
        </p>
        <Button variant="secondary" onClick={onRetry}>
          Thử lại
        </Button>
      </div>
    )
  }

  if (data.items.length === 0 && data.message) {
    // Hồ sơ chưa có dữ liệu phân tích từ CV: hướng dẫn sang trang CV
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Bạn chưa có CV đã phân tích.</p>
        <p className={styles.emptyText}>Tải CV lên và phân tích để xem việc làm gợi ý.</p>
        <Link className={styles.primaryLink} to="/candidate/cvs">
          Đến CV của tôi
        </Link>
      </div>
    )
  }

  if (data.items.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Chưa có tin tuyển dụng nào để gợi ý.</p>
      </div>
    )
  }

  // T35j: tin có ít nhất 1 yêu cầu có bằng chứng ở danh sách chính (phân trang); tin chưa có yêu cầu nào có bằng chứng
  // (kể cả tin chưa có yêu cầu) tách xuống nhóm cuối, thu gọn sẵn, chỉ hiện ở trang cuối của danh sách chính.
  // Màn hình ứng viên không hiện note của API (CLAUDE.md mục 5)
  const withEvidence = data.items.filter((item) => item.supported > 0)
  const withoutEvidence = data.items.filter((item) => !(item.supported > 0))
  const { pageItems, page: currentPage, totalPages } = paginate(withEvidence, page, CARD_PAGE_SIZE)
  const isLastPage = currentPage === totalPages

  function renderCard(item, headingLevel) {
    // Không có chi tiết (GET /jobs lỗi): thẻ chỉ có tên, địa điểm và dòng đối chiếu
    const job = (data.details && data.details.get(item.job.id)) || item.job
    return (
      <JobCard
        key={item.job.id}
        job={job}
        headingLevel={headingLevel}
        to={`/candidate/recommended-jobs/${item.job.id}`}
        coverage={{ supported: item.supported, total: item.total, coverage: item.coverage }}
        applied={Boolean(appliedJobIds && appliedJobIds.has(item.job.id))}
      />
    )
  }

  return (
    <>
      {withEvidence.length > 0 ? (
        <>
          <p className={styles.intro}>Tin đang tuyển, xếp theo tỉ lệ yêu cầu có bằng chứng trong hồ sơ của bạn.</p>
          <JobCardList>{pageItems.map((item) => renderCard(item, 2))}</JobCardList>
          <div className={styles.pagination}>
            <Pagination page={currentPage} totalPages={totalPages} onChange={onPageChange} />
          </div>
        </>
      ) : (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>Chưa có tin nào có yêu cầu tìm thấy bằng chứng trong hồ sơ của bạn.</p>
          <Link className={styles.primaryLink} to="/candidate/cvs/parsed">
            Cập nhật hồ sơ
          </Link>
        </div>
      )}

      {withoutEvidence.length > 0 && isLastPage && (
        <details className={styles.restGroup}>
          <summary className={styles.restToggle}>Chưa có bằng chứng trong hồ sơ ({withoutEvidence.length})</summary>
          <div className={styles.restList}>
            <JobCardList>{withoutEvidence.map((item) => renderCard(item, 3))}</JobCardList>
          </div>
        </details>
      )}
    </>
  )
}

export default RecommendedJobsPanel
