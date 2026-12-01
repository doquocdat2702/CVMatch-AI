import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getMyJobs } from '../../api/job.api'
import { getRecommendedCandidates } from '../../api/matching.api'
import Button from '../../components/common/Button'
import Loading from '../../components/common/Loading'
import Pagination from '../../components/common/Pagination'
import Select from '../../components/common/Select'
import Table from '../../components/common/Table'
import CandidateMatrixModal from '../../components/matching/CandidateMatrixModal'
import { getErrorMessage } from '../../utils/apiError'
import { formatNumber } from '../../utils/format'
import { paginate, readPage, withPage } from '../../utils/pagination'
import styles from './RecommendedCandidates.module.css'

// Lấy cả danh sách (mức tối đa API cho phép, recommend.service MAX_LIMIT) rồi phân trang phía client (D1)
const RECOMMENDED_LIMIT = 50

// "x/y yêu cầu có bằng chứng (z%)"
function formatCoverage(supported, total, coverage) {
  if (!total) return 'Tin tuyển dụng chưa có yêu cầu để đối chiếu'
  return `${supported}/${total} yêu cầu có bằng chứng (${formatNumber(coverage)}%)`
}

function jobOptionLabel(job) {
  return job.isOpen ? job.title : `${job.title} (đã đóng)`
}

// Ứng viên gợi ý cho một tin của chính nhà tuyển dụng này.
// Tin đang chọn và trang nằm trên URL (?jobId=&page=), tải lại trang vẫn giữ; không có thì lấy tin đầu danh sách.
function RecommendedCandidates() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = readPage(searchParams)

  const [jobs, setJobs] = useState(null)
  const [jobsLoading, setJobsLoading] = useState(true)
  const [jobsError, setJobsError] = useState('')
  const [jobsReloadKey, setJobsReloadKey] = useState(0)

  // Kết quả gắn với khóa của lần gọi (tin + lần thử lại): khóa khác khóa hiện tại nghĩa là đang tải
  const [result, setResult] = useState({ key: null, data: null, error: '' })
  const [reloadKey, setReloadKey] = useState(0)

  const [matrixTarget, setMatrixTarget] = useState(null)

  useEffect(() => {
    let ignore = false
    getMyJobs()
      .then((response) => {
        if (!ignore) setJobs(response.data)
      })
      .catch((err) => {
        if (!ignore) setJobsError(getErrorMessage(err, 'Không tải được danh sách tin tuyển dụng.'))
      })
      .finally(() => {
        if (!ignore) setJobsLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [jobsReloadKey])

  // jobId trên URL phải là tin của mình, không thì dùng tin đầu tiên
  const paramJobId = searchParams.get('jobId')
  const selectedJob = jobs ? jobs.find((job) => String(job.id) === paramJobId) || jobs[0] || null : null
  const jobId = selectedJob ? String(selectedJob.id) : ''
  const requestKey = jobId ? `${jobId}:${reloadKey}` : null

  useEffect(() => {
    if (!requestKey) return undefined
    let ignore = false
    getRecommendedCandidates(jobId, RECOMMENDED_LIMIT)
      .then((response) => {
        if (!ignore) setResult({ key: requestKey, data: response.data, error: '' })
      })
      .catch((err) => {
        if (!ignore) {
          setResult({ key: requestKey, data: null, error: getErrorMessage(err, 'Không tải được ứng viên gợi ý.') })
        }
      })
    return () => {
      ignore = true
    }
  }, [jobId, requestKey])

  function handleJobsRetry() {
    setJobsError('')
    setJobsLoading(true)
    setJobsReloadKey((key) => key + 1)
  }

  // Đổi tin: URL chỉ còn jobId nên ?page= bị bỏ, về trang 1. Thêm mục lịch sử để Back quay về tin trước,
  // không rời trang (QA-14)
  function handleJobChange(event) {
    setSearchParams({ jobId: event.target.value })
  }

  function handlePageChange(nextPage) {
    setSearchParams(withPage(searchParams, nextPage))
    window.scrollTo(0, 0)
  }

  const columns = [
    {
      key: 'candidate',
      title: 'Ứng viên',
      render: (item) => <span className={styles.name}>{item.candidate.fullName || 'Chưa có họ tên'}</span>,
    },
    {
      key: 'coverage',
      title: 'Coverage',
      render: (item) => formatCoverage(item.supported, item.total, item.coverage),
    },
    {
      key: 'actions',
      title: 'Thao tác',
      align: 'right',
      render: (item) => (
        <Button variant="ghost" size="sm" onClick={() => setMatrixTarget(item.candidate)}>
          Xem đối chiếu
        </Button>
      ),
    },
  ]

  let content
  if (jobsLoading) {
    content = <Loading text="Đang tải tin tuyển dụng..." />
  } else if (jobsError) {
    content = (
      <>
        <p className={styles.alertError} role="alert">
          {jobsError}
        </p>
        <Button variant="secondary" onClick={handleJobsRetry}>
          Thử lại
        </Button>
      </>
    )
  } else if (jobs.length === 0) {
    // W9B: trạng thái rỗng canh giữa trong khung, có hành động
    content = (
      <Table
        panel
        columns={columns}
        data={[]}
        empty={{
          title: 'Chưa có tin tuyển dụng nào.',
          text: 'Tạo tin và phân tích yêu cầu để xem ứng viên gợi ý.',
          action: (
            <Link className={styles.primaryLink} to="/recruiter/jobs/new">
              Tạo tin mới
            </Link>
          ),
        }}
      />
    )
  } else {
    // W9B: ô chọn tin có sẵn nằm trong thanh công cụ ngay trên bảng
    const filter = (
      <div className={styles.filter}>
        <Select
          label="Tin tuyển dụng"
          name="jobId"
          options={jobs.map((job) => ({ value: String(job.id), label: jobOptionLabel(job) }))}
          value={jobId}
          onChange={handleJobChange}
        />
      </div>
    )

    if (result.key !== requestKey) {
      content = (
        <>
          {filter}
          <Loading text="Đang đối chiếu ứng viên..." />
        </>
      )
    } else if (result.error) {
      content = (
        <>
          {filter}
          <p className={styles.alertError} role="alert">
            {result.error}
          </p>
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
            Thử lại
          </Button>
        </>
      )
    } else if (result.data.message) {
      // Tin chưa có yêu cầu nào: chưa có gì để đối chiếu
      content = (
        <Table
          panel
          columns={columns}
          data={[]}
          toolbar={filter}
          empty={{
            title: `${result.data.message}.`,
            text: 'Phân tích mô tả công việc hoặc thêm yêu cầu để đối chiếu với hồ sơ ứng viên.',
            action: (
              <Link className={styles.primaryLink} to={`/recruiter/jobs/${jobId}/requirements`}>
                Phân tích hoặc thêm yêu cầu
              </Link>
            ),
          }}
        />
      )
    } else {
      // Mỗi ứng viên một hàng: dùng mã hồ sơ ứng viên làm key của hàng
      const rows = result.data.items.map((item) => ({ ...item, id: item.candidate.id }))
      const { pageItems, page: currentPage, totalPages } = paginate(rows, page)
      content = (
        <>
          <Table
            panel
            columns={columns}
            data={pageItems}
            toolbar={filter}
            summary={rows.length > 0 ? `Hiển thị ${pageItems.length} trong ${rows.length}` : null}
            empty={{
              title: 'Chưa có ứng viên nào có CV đã phân tích.',
              text: 'Ứng viên sẽ hiện ở đây sau khi tải CV lên và phân tích CV.',
            }}
          />
          <div className={styles.pagination}>
            <Pagination page={currentPage} totalPages={totalPages} onChange={handlePageChange} />
          </div>
          {/* Coverage chỉ là chỉ số đối chiếu, luôn kèm câu nhắc của API */}
          {result.data.note && <p className={styles.note}>{result.data.note}</p>}
        </>
      )
    }
  }

  return (
    <>
      <h1>Ứng viên gợi ý</h1>
      <p className={styles.intro}>
        Ứng viên có CV đã phân tích, xếp theo số yêu cầu có bằng chứng trong hồ sơ, tối đa 50 người. Danh sách chỉ hỗ
        trợ đối chiếu, không phải xếp hạng năng lực.
      </p>

      {content}

      {matrixTarget && (
        <CandidateMatrixModal
          title={`Đối chiếu: ${matrixTarget.fullName || 'Ứng viên'} - ${selectedJob ? selectedJob.title : ''}`}
          jobId={jobId}
          candidateId={matrixTarget.id}
          onClose={() => setMatrixTarget(null)}
        />
      )}
    </>
  )
}

export default RecommendedCandidates
