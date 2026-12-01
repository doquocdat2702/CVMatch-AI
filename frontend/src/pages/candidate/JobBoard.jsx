import { useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getMyApplications } from '../../api/application.api'
import { getPublicCompany } from '../../api/company.api'
import { getCVs } from '../../api/cv.api'
import { getJobs } from '../../api/job.api'
import { getRecommendedJobs } from '../../api/matching.api'
import Button from '../../components/common/Button'
import Pagination from '../../components/common/Pagination'
import Panel from '../../components/layout/Panel'
import JobCard from '../../components/job/JobCard'
import JobCardList from '../../components/job/JobCardList'
import JobCardSkeleton from '../../components/job/JobCardSkeleton'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { getErrorMessage } from '../../utils/apiError'
import { APP_NAME } from '../../utils/appConfig'
import { BRANCHES, findBranch } from '../../utils/branches'
import { companyDisplayName } from '../../utils/jobText'
import { CARD_PAGE_SIZE, readPage, withPage } from '../../utils/pagination'
import { ROLES } from '../../utils/roles'
import RecommendedJobsPanel from './RecommendedJobsPanel'
import styles from './JobBoard.module.css'

// Tab nằm trên URL: "/" là Tất cả, "/?view=recommended" là Gợi ý theo CV
const VIEW_ALL = 'all'
const VIEW_RECOMMENDED = 'recommended'

// Gợi ý: lấy cả danh sách (mức tối đa API cho phép, recommend.service MAX_LIMIT) rồi phân trang phía client
const RECOMMENDED_LIMIT = 50
// Cỡ trang lớn nhất GET /jobs nhận (MAX_PAGE_SIZE của backend, QA-06)
const JOB_DETAILS_PAGE_SIZE = 50

// W11: API gợi ý chỉ trả mã, tên, địa điểm của tin; thẻ tin của tab Gợi ý cần thêm mức lương, kỹ năng, đoạn đầu
// mô tả, ngày đăng. Lấy từ GET /jobs có sẵn (gợi ý chỉ gồm tin đang mở, GET /jobs trả đúng các tin đó), đọc hết
// các trang rồi tra theo mã tin. Không thêm endpoint
async function loadOpenJobDetails() {
  const details = new Map()
  let page = 1
  let totalPages = 1
  do {
    const result = await getJobs({ page, limit: JOB_DETAILS_PAGE_SIZE })
    result.data.items.forEach((job) => details.set(job.id, job))
    totalPages = result.data.pagination.totalPages
    page += 1
  } while (page <= totalPages)
  return details
}

// Ô tìm kiếm nhận tối đa bằng độ dài cột title của Job
const SEARCH_MAX_LENGTH = 255

// Khối mở đầu trang chủ (T35f), chung cho khách và ứng viên: nền Xanh mực đặc, tên công ty serif lớn,
// số vị trí đang tuyển và ô tìm (tham số keyword của GET /jobs). T35j: keyword khớp tiêu đề tin HOẶC tên / alias kỹ năng
// trong yêu cầu của tin; dưới ô tìm có hàng "Tìm nhanh:" gồm các kỹ năng xuất hiện ở nhiều tin nhất (topSkills).
// T35g bỏ ô địa điểm; sau đó chủ dự án yêu cầu thêm hàng lọc "Chi nhánh" (3 chi nhánh, utils/branches.js, ?location=).
// Form không điều khiển (defaultValue) và đổi key theo URL: bấm Back / Xóa bộ lọc thì ô nhập lấy lại giá trị trên URL.
//   companyName: undefined khi đang tải (giữ chỗ để chữ không nhảy); openTotal: null khi chưa có số
//   topSkills: [tên Skill] cho hàng Tìm nhanh (rỗng thì ẩn hàng)
//   contained: HR / Admin xem trang này trong MainLayout (có Sidebar) nên khối không tràn hết bề ngang
const HERO_VALUE =
  'Các vị trí đang tuyển thuộc nhiều phòng ban khác nhau. Mỗi tin nêu rõ yêu cầu để bạn biết cần chuẩn bị gì trước ' +
  'khi nộp hồ sơ.'

function SearchHero({ companyName, openTotal, keyword, topSkills, onSearch, branch, onBranch, contained }) {
  const keywordId = useId()
  const quickLabelId = useId()
  const branchLabelId = useId()

  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSearch(String(form.get('keyword')).trim())
  }

  let countText = ' '
  if (openTotal === 0) countText = 'Hiện chưa có vị trí đang tuyển'
  else if (openTotal !== null) countText = `${openTotal} vị trí đang tuyển`

  return (
    <section className={contained ? `${styles.hero} ${styles.heroContained}` : styles.hero}>
      <div className={styles.heroInner}>
        {/* W6: số vị trí thành huy hiệu dạng viên thuốc phía trên tên công ty (thay dòng dưới tên, không lặp).
            Chưa có số thì huy hiệu chỉ giữ chỗ, trình đọc màn hình bỏ qua */}
        <p
          className={openTotal === null ? `${styles.heroBadge} ${styles.heroBadgePending}` : styles.heroBadge}
          aria-hidden={openTotal === null ? true : undefined}
        >
          {countText}
        </p>
        <h1 className={styles.heroTitle}>
          <span className={styles.heroLead}>Cơ hội nghề nghiệp tại</span>{' '}
          {/* W7: tên bỏ tiền tố loại hình doanh nghiệp ("DTSOFTWARE"); tên pháp lý đầy đủ ở footer, trang Giới thiệu */}
          <span className={styles.heroCompany}>{companyName === undefined ? ' ' : companyDisplayName(companyName)}</span>
        </h1>
        {/* W4: một dòng giá trị ngắn, không "chúng tôi" (quy ước T35h) */}
        <p className={styles.heroValue}>{HERO_VALUE}</p>

        <form key={keyword} className={styles.search} role="search" onSubmit={handleSubmit}>
          <div className={styles.field}>
            {/* Kính lúp (W6): icon chức năng duy nhất của ô tìm, SVG viết tay 16px, chỉ hiện trong SiteLayout */}
            <svg
              className={styles.searchIcon}
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="7" cy="7" r="4.75" />
              <path d="M10.5 10.5 14 14" />
            </svg>
            <label className={styles.srOnly} htmlFor={keywordId}>
              Vị trí hoặc kỹ năng
            </label>
            <input
              id={keywordId}
              className={styles.input}
              type="search"
              name="keyword"
              defaultValue={keyword}
              placeholder="Vị trí hoặc kỹ năng, ví dụ: React, Kiểm thử"
              maxLength={SEARCH_MAX_LENGTH}
              autoComplete="off"
            />
          </div>
          <button type="submit" className={styles.searchButton}>
            Tìm
          </button>
        </form>

        {/* Lọc theo chi nhánh (theo yêu cầu chủ dự án, thay quyết định bỏ lọc địa điểm của T35g): "Tất cả" + 3 chi nhánh,
            giữ trên URL ?location=, dùng tham số location có sẵn của GET /jobs. aria-pressed báo chi nhánh đang chọn */}
        <div className={styles.quick}>
          <span id={branchLabelId} className={styles.quickLabel}>
            Chi nhánh:
          </span>
          <ul className={styles.quickList} aria-labelledby={branchLabelId}>
            {[{ key: 'all', name: 'Tất cả', query: '' }, ...BRANCHES].map((item) => {
              const selected = (branch ? branch.query : '') === item.query
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    className={selected ? `${styles.quickButton} ${styles.quickSelected}` : styles.quickButton}
                    aria-pressed={selected}
                    onClick={() => onBranch(item.query)}
                  >
                    {item.name}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        {/* Tìm nhanh theo kỹ năng: bấm là tìm theo kỹ năng đó, đang chọn thì bấm lại để bỏ (aria-pressed) */}
        {topSkills.length > 0 && (
          <div className={styles.quick}>
            <span id={quickLabelId} className={styles.quickLabel}>
              Tìm nhanh:
            </span>
            <ul className={styles.quickList} aria-labelledby={quickLabelId}>
              {topSkills.map((skill) => {
                const selected = keyword.toLocaleLowerCase('vi') === skill.toLocaleLowerCase('vi')
                return (
                  <li key={skill}>
                    <button
                      type="button"
                      className={selected ? `${styles.quickButton} ${styles.quickSelected}` : styles.quickButton}
                      aria-pressed={selected}
                      onClick={() => onSearch(selected ? '' : skill)}
                    >
                      {skill}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

// Khối "Quy trình ứng tuyển" dưới danh sách tin (T35j), chỉ khách và ứng viên. 4 bước là trình tự thật nên đánh số.
// Số thứ tự chỉ do <ol> sinh ra (CSS counter vẽ ô số ở ::before), không in số bằng tay, nên không bao giờ ra "1. 1".
// Mỗi bước một câu. Không hứa thời gian phản hồi, không có câu nhắc về quyết định tuyển dụng (câu đó ở /terms, /privacy, HR).
//   action: { to, label } nút dưới khối (khách: Đăng ký tài khoản; ứng viên chưa có CV: Tải CV lên), null thì không có
const PROCESS_STEPS = [
  'Tạo tài khoản và tải CV lên.',
  'Xem yêu cầu nào của vị trí đã có bằng chứng trong hồ sơ.',
  'Chọn CV gửi kèm và nộp đơn ứng tuyển.',
  'Theo dõi trạng thái đơn ở mục Đơn ứng tuyển.',
]

// Khối "Về <tên công ty>" (W4) ngay sau danh sách tin, trước Quy trình ứng tuyển: phần giới thiệu từ
// GET /company/public, tối đa 4 dòng + "Tìm hiểu thêm" sang /about. Giới thiệu trống (hoặc chưa tải được) thì
// không render gì. Một dải trắng tràn bề ngang, xen giữa danh sách và Quy trình (nền Nền) để trang có nhịp
// Khối "Vì sao làm việc tại <tên công ty>" (W8): sau danh sách tin, trước Quy trình ứng tuyển, chỉ SiteLayout.
// TODO(chủ dự án): nội dung do chủ dự án cung cấp, sửa tại đây. Mảng rỗng (hoặc mọi mục rỗng) thì ẨN HẲN cả khối,
// không hiện ô trống. Mỗi ô một Panel: tiêu đề ngắn + một câu, không icon trang trí
const WHY_ITEMS = [
  {
    tieuDe: 'Dự án thực tế',
    moTa: 'Bạn tham gia trực tiếp vào các sản phẩm đang được sử dụng, không dừng ở môi trường thử nghiệm.',
  },
  {
    tieuDe: 'Học từ đội ngũ chuyên môn',
    moTa: 'Mỗi dự án đều có người kèm cặp, trao đổi kỹ thuật và rà soát mã nguồn trong nhóm.',
  },
  {
    tieuDe: 'Không gian thử thách',
    moTa: 'Bạn nhận phần việc đúng năng lực và mở rộng dần phạm vi khi đã sẵn sàng.',
  },
  {
    tieuDe: 'Phát triển lâu dài',
    moTa: 'Lộ trình công việc được trao đổi rõ ràng để bạn biết cần chuẩn bị gì cho bước tiếp theo.',
  },
]

function WhyBlock({ name }) {
  const items = WHY_ITEMS.filter((item) => (item.tieuDe || '').trim() && (item.moTa || '').trim())
  if (items.length === 0 || !name) return null
  return (
    <section className={styles.why} aria-labelledby="why-title">
      <h2 id="why-title" className={`${styles.sectionTitle} ${styles.whyTitle}`}>
        Vì sao làm việc tại {companyDisplayName(name)}
      </h2>
      <ul className={styles.whyGrid}>
        {items.map((item) => (
          <li key={item.tieuDe}>
            <Panel>
              <h3 className={styles.whyItemTitle}>{item.tieuDe}</h3>
              <p className={styles.whyItemText}>{item.moTa}</p>
            </Panel>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CompanyBlock({ name, description }) {
  const text = (description || '').trim()
  if (!name || !text) return null
  return (
    <section className={styles.company} aria-labelledby="company-title">
      <h2 id="company-title" className={styles.sectionTitle}>
        Về {name}
      </h2>
      <p className={styles.companyText}>{text}</p>
      <Link className={styles.companyLink} to="/about">
        Tìm hiểu thêm
      </Link>
    </section>
  )
}

function ProcessBlock({ action }) {
  return (
    <section className={styles.process} aria-labelledby="process-title">
      <h2 id="process-title" className={`${styles.sectionTitle} ${styles.processTitle}`}>
        Quy trình ứng tuyển
      </h2>
      <ol className={styles.steps}>
        {PROCESS_STEPS.map((step) => (
          <li key={step} className={styles.step}>
            {step}
          </li>
        ))}
      </ol>
      {action && (
        <div className={styles.processFooter}>
          <Link className={styles.processAction} to={action.to}>
            {action.label}
          </Link>
        </div>
      )}
    </section>
  )
}

// Bảng tin việc làm, trang chủ công khai "/": ai cũng xem được, không cần đăng nhập.
// Ứng viên có thêm tab "Gợi ý theo CV của bạn" (T35d, thay cho trang /candidate/recommended-jobs).
// Tìm kiếm (T35f) nằm trên URL (?keyword=) và chỉ áp cho tab Tất cả: tìm thì về tab Tất cả,
// sang tab Gợi ý thì bỏ bộ lọc (danh sách gợi ý là toàn bộ tin đã xếp theo coverage)
function JobBoard() {
  const { isAuthenticated, role } = useAuth()
  const isCandidate = isAuthenticated && role === ROLES.CANDIDATE
  // Khách và ứng viên xem trong SiteLayout; HR / Admin vào "/" thì trang nằm trong MainLayout
  const inSiteLayout = !isAuthenticated || isCandidate

  useDocumentTitle('Việc làm')

  const [searchParams, setSearchParams] = useSearchParams()
  // Trang hiện tại nằm trên URL (?page=2): tải lại trang hoặc bấm Back vẫn đúng trang
  const page = readPage(searchParams)
  // Khách, HR, Admin không có tab: luôn xem Tất cả, kể cả khi URL có ?view=recommended
  const view = isCandidate && searchParams.get('view') === VIEW_RECOMMENDED ? VIEW_RECOMMENDED : VIEW_ALL
  // ?page= thuộc về tab đang mở; tab còn lại luôn ở trang 1 (đổi tab là về trang 1)
  const jobsPage = view === VIEW_ALL ? page : 1
  const recommendedPage = view === VIEW_RECOMMENDED ? page : 1
  const keyword = (searchParams.get('keyword') || '').trim()
  // Chi nhánh đang lọc (?location=), chỉ nhận đúng 3 chi nhánh của utils/branches.js
  const branch = findBranch(searchParams.get('location') || '')
  const location = branch ? branch.query : ''
  const filterActive = Boolean(keyword || location)

  // Kết quả gắn với đúng truy vấn đã gửi: truy vấn trên URL đổi (đổi trang, tìm kiếm, bấm Back) thì
  // key khác nhau nghĩa là đang tải, không phải tự bật / tắt cờ loading ở từng chỗ
  const [reloadKey, setReloadKey] = useState(0)
  const queryKey = JSON.stringify([jobsPage, keyword, location, reloadKey])
  const [jobsResult, setJobsResult] = useState({ key: null, data: null, error: '' })
  const loading = jobsResult.key !== queryKey
  const data = loading ? null : jobsResult.data
  const error = loading ? '' : jobsResult.error

  // Tổng số tin đang mở (không lọc) cho dòng "N vị trí đang tuyển" của khối mở đầu
  const [openTotal, setOpenTotal] = useState(null)
  // Kỹ năng cho hàng "Tìm nhanh" (topSkills của GET /jobs, T35j), lấy cùng lần gọi đếm tin đang mở
  const [topSkills, setTopSkills] = useState([])
  // undefined = đang tải tên công ty; lỗi thì dùng tên hệ thống
  const [companyName, setCompanyName] = useState(undefined)
  // Phần giới thiệu công ty cho khối "Về <tên công ty>" (W4); rỗng thì ẩn khối
  const [companyDescription, setCompanyDescription] = useState('')

  // Gợi ý theo CV: tải ngay khi vào trang (kể cả đang ở tab Tất cả) để tab hiện được số tin
  const [recommended, setRecommended] = useState(null)
  const [recommendedLoading, setRecommendedLoading] = useState(isCandidate)
  const [recommendedError, setRecommendedError] = useState('')
  const [recommendedReloadKey, setRecommendedReloadKey] = useState(0)

  // Mã các tin ứng viên đã nộp đơn: lấy MỘT lần khi vào trang (không gọi theo từng tin) để gắn nhãn "Đã ứng tuyển"
  const [appliedJobIds, setAppliedJobIds] = useState(() => new Set())
  // CV của ứng viên cho dòng nhắc phía trên danh sách: 'none' chưa có CV, 'unanalysed' chưa có CV đã phân tích,
  // 'ready' đã có; null khi chưa biết (đang tải hoặc lỗi thì không nhắc)
  const [cvState, setCvState] = useState(null)

  const tabsId = useId()
  const tabRefs = { [VIEW_ALL]: useRef(null), [VIEW_RECOMMENDED]: useRef(null) }
  // Đổi trang thì cuộn tới đầu danh sách (dưới khối mở đầu), không cuộn lên tận đầu trang
  const resultsRef = useRef(null)

  useEffect(() => {
    let ignore = false
    getPublicCompany()
      .then((result) => {
        if (ignore) return
        setCompanyName(result.data.name || APP_NAME)
        setCompanyDescription(result.data.description || '')
      })
      .catch(() => {
        if (!ignore) setCompanyName(APP_NAME)
      })
    getJobs({ page: 1, limit: 1 })
      .then((result) => {
        if (ignore) return
        setOpenTotal(result.data.pagination.total)
        setTopSkills(result.data.topSkills || [])
      })
      .catch(() => {
        // Không có số thì khối mở đầu chỉ bỏ dòng này
      })
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    if (!isCandidate) return undefined
    let ignore = false
    getMyApplications()
      .then((result) => {
        if (!ignore) setAppliedJobIds(new Set(result.data.items.map((item) => item.job.id)))
      })
      .catch(() => {
        // Không tải được thì chỉ thiếu nhãn, bảng tin vẫn hiện bình thường
      })
    getCVs()
      .then((result) => {
        if (ignore) return
        if (result.data.length === 0) setCvState('none')
        else setCvState(result.data.some((cv) => cv.status === 'COMPLETED') ? 'ready' : 'unanalysed')
      })
      .catch(() => {
        // Không biết tình trạng CV thì không nhắc
      })
    return () => {
      ignore = true
    }
  }, [isCandidate])

  useEffect(() => {
    let ignore = false
    const key = queryKey
    getJobs({ page: jobsPage, limit: CARD_PAGE_SIZE, keyword, location })
      .then((result) => {
        if (!ignore) setJobsResult({ key, data: result.data, error: '' })
      })
      .catch((err) => {
        if (!ignore) {
          setJobsResult({ key, data: null, error: getErrorMessage(err, 'Không tải được danh sách tin tuyển dụng.') })
        }
      })
    return () => {
      ignore = true
    }
  }, [queryKey, jobsPage, keyword, location])

  // Chỉ ứng viên mới gọi API gợi ý (API chỉ cho role CANDIDATE)
  useEffect(() => {
    if (!isCandidate) return undefined
    let ignore = false
    getRecommendedJobs(RECOMMENDED_LIMIT)
      .then(async (result) => {
        // Không tải được chi tiết tin thì thẻ chỉ có tên, địa điểm và dòng đối chiếu
        const details = await loadOpenJobDetails().catch(() => new Map())
        if (!ignore) setRecommended({ ...result.data, details })
      })
      .catch((err) => {
        if (!ignore) setRecommendedError(getErrorMessage(err, 'Không tải được việc làm gợi ý.'))
      })
      .finally(() => {
        if (!ignore) setRecommendedLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [isCandidate, recommendedReloadKey])

  // Đổi tab thì về trang 1 của tab mới (D1). Sang tab Gợi ý thì bỏ bộ lọc tìm kiếm (chỉ áp cho tab Tất cả)
  function selectView(nextView) {
    if (nextView === view) return
    const params = withPage(searchParams, 1)
    if (nextView === VIEW_RECOMMENDED) {
      params.set('view', VIEW_RECOMMENDED)
      params.delete('keyword')
      params.delete('location')
    } else {
      params.delete('view')
    }
    setSearchParams(params)
  }

  // Bàn phím trên tab: mũi tên trái / phải chuyển tab, Home / End về tab đầu / cuối
  function handleTabKeyDown(event) {
    let nextView = null
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      nextView = view === VIEW_ALL ? VIEW_RECOMMENDED : VIEW_ALL
    } else if (event.key === 'Home') {
      nextView = VIEW_ALL
    } else if (event.key === 'End') {
      nextView = VIEW_RECOMMENDED
    }
    if (!nextView) return
    event.preventDefault()
    selectView(nextView)
    tabRefs[nextView].current.focus()
  }

  // Tìm: về tab Tất cả, trang 1, giữ chi nhánh đang chọn. Ô để trống thì bỏ tham số đó khỏi URL
  function handleSearch(nextKeyword) {
    const params = withPage(searchParams, 1)
    params.delete('view')
    if (nextKeyword) params.set('keyword', nextKeyword)
    else params.delete('keyword')
    setSearchParams(params)
  }

  // Chọn chi nhánh: về tab Tất cả, trang 1, giữ từ khóa. Chuỗi rỗng (Tất cả) thì bỏ ?location=
  function handleBranch(nextLocation) {
    const params = withPage(searchParams, 1)
    params.delete('view')
    if (nextLocation) params.set('location', nextLocation)
    else params.delete('location')
    setSearchParams(params)
  }

  function clearFilter() {
    const params = withPage(searchParams, 1)
    params.delete('keyword')
    params.delete('location')
    setSearchParams(params)
  }

  // Câu mô tả bộ lọc: 'khớp với “React” tại Hà Nội' / 'tại Đà Nẵng'
  const filterPhrase = [keyword && `khớp với “${keyword}”`, branch && `tại ${branch.name}`].filter(Boolean).join(' ')

  function scrollToResults() {
    if (resultsRef.current) resultsRef.current.scrollIntoView({ block: 'start' })
  }

  function handlePageChange(nextPage) {
    setSearchParams(withPage(searchParams, nextPage))
    scrollToResults()
  }

  // Tab Gợi ý phân trang phía client: dữ liệu đã có sẵn, chỉ đổi ?page=
  function handleRecommendedPageChange(nextPage) {
    setSearchParams(withPage(searchParams, nextPage))
    scrollToResults()
  }

  function handleRetry() {
    setReloadKey((key) => key + 1)
  }

  function handleRecommendedRetry() {
    setRecommendedError('')
    setRecommendedLoading(true)
    setRecommendedReloadKey((key) => key + 1)
  }

  let content
  if (loading) {
    content = <JobCardSkeleton count={4} />
  } else if (error) {
    content = (
      <div className={styles.state}>
        <p className={styles.alertError} role="alert">
          {error}
        </p>
        <Button variant="secondary" onClick={handleRetry}>
          Thử lại
        </Button>
      </div>
    )
  } else if (data.pagination.total === 0 && filterActive) {
    content = (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Không có vị trí nào {filterPhrase}.</p>
        <p className={styles.emptyText}>
          {keyword ? 'Thử tên vị trí, kỹ năng hoặc chi nhánh khác.' : 'Thử chọn chi nhánh khác hoặc xem tất cả vị trí.'}
        </p>
        <Button variant="secondary" onClick={clearFilter}>
          Xóa bộ lọc
        </Button>
      </div>
    )
  } else if (data.pagination.total === 0) {
    content = (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Hiện chưa có vị trí đang tuyển.</p>
        <p className={styles.emptyText}>Tin mới sẽ hiện ở đây ngay khi được đăng.</p>
      </div>
    )
  } else if (data.items.length === 0) {
    // Có tin nhưng số trang trên URL vượt quá số trang thật (vd ?page=99)
    content = (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Trang này không có tin tuyển dụng nào.</p>
        <Button variant="secondary" onClick={() => handlePageChange(1)}>
          Về trang đầu
        </Button>
      </div>
    )
  } else {
    content = (
      <>
        <JobCardList>
          {data.items.map((job) => (
            // Khách: thẻ nằm dưới h2 "Vị trí đang tuyển"; ứng viên: dưới cụm tab, thẻ là h2
            <JobCard key={job.id} job={job} applied={appliedJobIds.has(job.id)} headingLevel={isCandidate ? 2 : 3} />
          ))}
        </JobCardList>
        <div className={styles.pagination}>
          <Pagination page={jobsPage} totalPages={data.pagination.totalPages} onChange={handlePageChange} />
        </div>
      </>
    )
  }

  // Câu kết quả khi đang lọc, kèm nút bỏ lọc (danh sách rỗng thì khối rỗng đã có nút này)
  const filterSummary = filterActive && data && data.pagination.total > 0 && (
    <div className={styles.filterSummary}>
      <p className={styles.filterText} role="status">
        {data.pagination.total} vị trí {filterPhrase}
      </p>
      <Button variant="ghost" size="sm" onClick={clearFilter}>
        Xóa bộ lọc
      </Button>
    </div>
  )

  // Ứng viên chưa có CV đã phân tích: một dòng nhắc gọn phía trên danh sách
  let cvReminder = null
  if (isCandidate && (cvState === 'none' || cvState === 'unanalysed')) {
    cvReminder = (
      <p className={styles.reminder}>
        {cvState === 'none'
          ? 'Tải CV để ứng tuyển nhanh và xem gợi ý việc làm theo hồ sơ.'
          : 'Phân tích CV để ứng tuyển nhanh và xem gợi ý việc làm theo hồ sơ.'}{' '}
        <Link className={styles.reminderLink} to="/candidate/cvs">
          {cvState === 'none' ? 'Tải CV lên' : 'Đến CV của tôi'}
        </Link>
      </p>
    )
  }

  const allPanel = (
    <>
      {cvReminder}
      {filterSummary}
      {content}
    </>
  )

  const hero = (
    <SearchHero
      companyName={companyName}
      openTotal={openTotal}
      keyword={keyword}
      topSkills={topSkills}
      onSearch={handleSearch}
      branch={branch}
      onBranch={handleBranch}
      contained={!inSiteLayout}
    />
  )

  // Khách, HR, Admin: chỉ danh sách, không tab
  if (!isCandidate) {
    return (
      <>
        {hero}
        <div ref={resultsRef} className={styles.results}>
          {/* W6: kèm tổng số tin đang mở, chữ nhạt (không theo bộ lọc; đang lọc thì dòng kết quả nói số khớp) */}
          <h2 className={`${styles.sectionTitle} ${styles.resultsTitle}`}>
            Vị trí đang tuyển
            {openTotal !== null && <span className={styles.titleCount}> ({openTotal})</span>}
          </h2>
          {allPanel}
        </div>
        {inSiteLayout && <CompanyBlock name={companyName} description={companyDescription} />}
        {inSiteLayout && <WhyBlock name={companyName} />}
        {inSiteLayout && <ProcessBlock action={{ to: '/register', label: 'Đăng ký tài khoản' }} />}
      </>
    )
  }

  // Số trong ngoặc chỉ hiện khi đã có dữ liệu thật, chưa có thì tab chỉ có chữ
  const allCount = data && !error ? data.pagination.total : null
  // Tab Gợi ý chỉ đếm tin có ít nhất 1 yêu cầu có bằng chứng (T35j); tin còn lại nằm ở nhóm cuối của tab
  const recommendedCount =
    recommended && !recommendedError ? recommended.items.filter((item) => item.supported > 0).length : null

  const tabs = [
    { view: VIEW_ALL, label: 'Tất cả', count: allCount },
    { view: VIEW_RECOMMENDED, label: 'Gợi ý theo CV của bạn', count: recommendedCount },
  ]

  return (
    <>
      {hero}
      <div ref={resultsRef} className={styles.results}>
        <div className={styles.tabs} role="tablist" aria-label="Danh sách việc làm">
          {tabs.map((tab) => {
            const selected = tab.view === view
            return (
              <button
                key={tab.view}
                ref={tabRefs[tab.view]}
                id={`${tabsId}-tab-${tab.view}`}
                type="button"
                role="tab"
                className={selected ? `${styles.tab} ${styles.tabSelected}` : styles.tab}
                aria-selected={selected}
                aria-controls={`${tabsId}-panel-${tab.view}`}
                // Chỉ tab đang chọn nằm trong thứ tự Tab, chuyển tab bằng mũi tên
                tabIndex={selected ? 0 : -1}
                onClick={() => selectView(tab.view)}
                onKeyDown={handleTabKeyDown}
              >
                {tab.label}
                {tab.count !== null && ` (${tab.count})`}
              </button>
            )
          })}
        </div>

        {/* Cả 2 panel luôn nằm trong trang (panel không chọn bị ẩn) để đổi tab không phải tải lại */}
        <div
          id={`${tabsId}-panel-${VIEW_ALL}`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-${VIEW_ALL}`}
          hidden={view !== VIEW_ALL}
        >
          {allPanel}
        </div>
        <div
          id={`${tabsId}-panel-${VIEW_RECOMMENDED}`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-${VIEW_RECOMMENDED}`}
          hidden={view !== VIEW_RECOMMENDED}
        >
          <RecommendedJobsPanel
            data={recommended}
            loading={recommendedLoading}
            error={recommendedError}
            onRetry={handleRecommendedRetry}
            page={recommendedPage}
            onPageChange={handleRecommendedPageChange}
            appliedJobIds={appliedJobIds}
          />
        </div>
      </div>
      <CompanyBlock name={companyName} description={companyDescription} />
      <WhyBlock name={companyName} />
      <ProcessBlock action={cvState === 'none' ? { to: '/candidate/cvs', label: 'Tải CV lên' } : null} />
    </>
  )
}

export default JobBoard
