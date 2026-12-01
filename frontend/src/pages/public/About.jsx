import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getPublicCompany } from '../../api/company.api'
import { getJobs } from '../../api/job.api'
import Button from '../../components/common/Button'
import Loading from '../../components/common/Loading'
import BranchList from '../../components/company/BranchList'
import PageHeader from '../../components/layout/PageHeader'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { getErrorMessage } from '../../utils/apiError'
import { BRANCHES } from '../../utils/branches'
import { companyDisplayName } from '../../utils/jobText'
import { isWebLink, shortWebLink } from '../../utils/webLink'
import styles from './About.module.css'

// Công ty chưa có phần giới thiệu (HR nhập ở trang Thông tin công ty): đoạn mở đầu chung, không số liệu bịa
const LEAD_FALLBACK =
  'Chúng tôi tuyển dụng cho nhiều vị trí thuộc các phòng ban khác nhau, tại ba chi nhánh Hà Nội, Đà Nẵng và ' +
  'TP. Hồ Chí Minh. Trang này là nơi công bố toàn bộ tin tuyển dụng đang mở và tiếp nhận hồ sơ ứng viên.'

// Ba điều ứng viên có thể chờ đợi khi ứng tuyển: chỉ nói điều hệ thống thật sự làm (W2, viết lại thành 3 mục có tiêu đề)
const PROMISES = [
  {
    title: 'Yêu cầu rõ ràng ngay từ tin tuyển dụng',
    text:
      'Mỗi tin nêu rõ yêu cầu bắt buộc và yêu cầu ưu tiên. Bạn biết vị trí cần gì trước khi quyết định nộp hồ sơ.',
  },
  {
    title: 'Bạn tự xem hồ sơ của mình đáp ứng đến đâu',
    text:
      'Sau khi tải CV lên, bạn xem được yêu cầu nào của vị trí đã có trong hồ sơ, yêu cầu nào còn thiếu, và tự cập ' +
      'nhật hồ sơ bất cứ lúc nào.',
  },
  {
    title: 'Theo dõi đơn ứng tuyển ở một nơi',
    text:
      'Mọi đơn đều được ghi nhận. Bạn thấy đơn đang ở bước nào và nhận thông báo mỗi khi trạng thái thay đổi.',
  },
]

// Trang Giới thiệu "/about" (công khai). Làm lại giao diện + nội dung theo yêu cầu chủ dự án:
// phần mở đầu (tên, giới thiệu do HR nhập, khung thông tin nhanh), 3 chi nhánh (BranchList: số vị trí thật + link
// lọc trang chủ), 3 điều ứng viên có thể chờ đợi, khối kêu gọi xem việc làm. Dữ liệu: GET /company/public, GET /jobs.
// Trường trống thì ẩn dòng; không có số liệu nào ngoài dữ liệu thật của hệ thống
function About() {
  useDocumentTitle('Giới thiệu')
  const [company, setCompany] = useState(null)
  const [openTotal, setOpenTotal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    getPublicCompany()
      .then((result) => {
        if (!ignore) setCompany(result.data)
      })
      .catch((err) => {
        if (!ignore) setError(getErrorMessage(err, 'Không tải được thông tin công ty.'))
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    // Tổng số vị trí đang mở cho khung thông tin nhanh; lỗi thì chỉ bỏ dòng này
    getJobs({ page: 1, limit: 1 })
      .then((result) => {
        if (!ignore) setOpenTotal(result.data.pagination.total)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [reloadKey])

  function handleRetry() {
    setError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  if (loading) {
    return <Loading text="Đang tải thông tin công ty..." />
  }

  if (error) {
    return (
      <div className={styles.page}>
        <PageHeader title="Giới thiệu" />
        <p className={styles.alertError} role="alert">
          {error}
        </p>
        <Button variant="secondary" onClick={handleRetry}>
          Thử lại
        </Button>
      </div>
    )
  }

  const name = company.name
  const shortName = companyDisplayName(name)
  const description = (company.description || '').trim()
  const address = (company.address || '').trim()
  const website = (company.website || '').trim()

  const facts = [
    openTotal !== null && { label: 'Vị trí đang tuyển', value: String(openTotal) },
    { label: 'Chi nhánh', value: BRANCHES.map((branch) => branch.name).join(', ') },
    address && { label: 'Trụ sở', value: address },
    website && {
      label: 'Website',
      // Chỉ đặt vào href khi là http(s) hợp lệ (utils/webLink.js), dữ liệu lạ hiện dạng chữ
      value: isWebLink(website) ? (
        <a className={styles.link} href={website} target="_blank" rel="noopener noreferrer">
          {shortWebLink(website)}
          <span className={styles.srOnly}>, mở trong tab mới</span>
        </a>
      ) : (
        website
      ),
    },
  ].filter(Boolean)

  return (
    <div className={styles.page}>
      {/* Mở đầu: chữ bên trái (tên ngắn serif lớn, tên pháp lý, giới thiệu), khung thông tin nhanh bên phải */}
      <header className={styles.intro}>
        <div className={styles.introText}>
          <h1 className={styles.title}>Về {shortName}</h1>
          {shortName !== name && <p className={styles.legalName}>{name}</p>}
          {/* Giữ nguyên xuống dòng như HR nhập ở trang Thông tin công ty */}
          <p className={styles.lead}>{description || LEAD_FALLBACK}</p>
        </div>
        <dl className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.label} className={styles.fact}>
              <dt className={styles.factTerm}>{fact.label}</dt>
              <dd className={styles.factValue}>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section className={styles.section} aria-labelledby="about-branches">
        <div className={styles.sectionHead}>
          <h2 id="about-branches" className={styles.sectionTitle}>
            Ba chi nhánh tuyển dụng
          </h2>
          <p className={styles.sectionText}>
            Mỗi tin tuyển dụng ghi rõ nơi làm việc. Chọn chi nhánh gần bạn để xem các vị trí đang mở tại đó.
          </p>
        </div>
        <BranchList />
      </section>

      <section className={styles.section} aria-labelledby="about-promises">
        <div className={styles.sectionHead}>
          <h2 id="about-promises" className={styles.sectionTitle}>
            Ứng tuyển tại {shortName}
          </h2>
        </div>
        <ul className={styles.promises}>
          {PROMISES.map((item) => (
            <li key={item.title} className={styles.promise}>
              <h3 className={styles.promiseTitle}>{item.title}</h3>
              <p className={styles.promiseText}>{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Khối kêu gọi cuối trang: nền Xanh nhạt, một việc chính */}
      <section className={styles.cta} aria-labelledby="about-cta">
        <div>
          <h2 id="about-cta" className={styles.ctaTitle}>
            Tìm vị trí phù hợp với bạn
          </h2>
          <p className={styles.ctaText}>Xem tất cả tin đang mở, lọc theo kỹ năng hoặc chi nhánh.</p>
        </div>
        <div className={styles.ctaActions}>
          <Link className={styles.primaryLink} to="/">
            Xem tin tuyển dụng
          </Link>
          <Link className={styles.secondaryLink} to="/contact">
            Liên hệ tuyển dụng
          </Link>
        </div>
      </section>
    </div>
  )
}

export default About
