import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getPublicCompany } from '../../api/company.api'
import Loading from '../../components/common/Loading'
import BranchList from '../../components/company/BranchList'
import PageHeader from '../../components/layout/PageHeader'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { CONTACT_EMAIL, CONTACT_PHONE, FACEBOOK_URL, YOUTUBE_URL } from '../../utils/appConfig'
import { isWebLink, shortWebLink } from '../../utils/webLink'
import styles from './Contact.module.css'

// Giờ làm việc (chủ dự án duyệt). Chuỗi rỗng thì ẩn dòng
const WORKING_HOURS = 'Thứ 2 – Thứ 6, 8:00 – 17:00'

// Thời gian phản hồi dự kiến (chủ dự án duyệt). Chuỗi rỗng thì ẩn câu hỏi này
const RESPONSE_TIME_ANSWER = 'Chúng tôi phản hồi trong vòng 24 giờ làm việc.'

// Câu hỏi thường gặp: chỉ trả lời đúng điều hệ thống đang làm (định dạng CV, rút đơn, quên mật khẩu... theo CLAUDE.md)
const FAQ = [
  {
    question: 'Tôi nộp hồ sơ bằng cách nào?',
    answer:
      'Chọn tin tuyển dụng muốn ứng tuyển, bấm Ứng tuyển ngay rồi chọn CV gửi kèm. Đơn được ghi nhận ngay và bạn ' +
      'theo dõi được tình trạng xử lý trong mục Đơn ứng tuyển.',
  },
  {
    question: 'Hệ thống nhận CV định dạng nào?',
    answer:
      'File PDF hoặc Word (.docx), tối đa 5 MB. CV dạng ảnh chụp hoặc bản scan không đọc được chữ, bạn nên dùng file ' +
      'có chữ chọn được.',
  },
  {
    question: 'Tôi ứng tuyển nhiều vị trí cùng lúc được không?',
    answer: 'Được. Mỗi vị trí là một đơn riêng và bạn chọn CV gửi kèm cho từng đơn.',
  },
  {
    question: 'Sau khi nộp, tôi sửa hồ sơ được không?',
    answer: 'Bạn sửa hồ sơ của mình bất cứ lúc nào. CV đã gửi kèm một đơn vẫn được giữ nguyên như lúc nộp.',
  },
  {
    question: 'Tôi muốn rút đơn đã nộp?',
    answer:
      'Bạn rút được đơn trong mục Đơn ứng tuyển khi đơn còn ở trạng thái Đã ứng tuyển. Khi đơn đã chuyển sang Đang xem ' +
      'xét thì không rút được nữa.',
  },
  {
    question: 'Tôi quên mật khẩu?',
    answer:
      'Bấm Quên mật khẩu ở trang Đăng nhập và nhập email đã đăng ký. Hệ thống gửi link đặt lại mật khẩu, link có ' +
      'hiệu lực trong 15 phút.',
  },
  { question: 'Bao lâu tôi nhận được phản hồi?', answer: RESPONSE_TIME_ANSWER },
].filter((item) => item.answer.trim())

// tel: chỉ nhận chữ số và dấu +, bỏ khoảng trắng, dấu chấm hay gạch ngang trong số hiển thị
function toTelHref(phone) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

// Link mở tab mới: báo trước cho trình đọc màn hình (như footer)
function NewTabHint() {
  return <span className={styles.srOnly}>, mở trong tab mới</span>
}

// Trang Liên hệ "/contact" (công khai). Làm lại giao diện + nội dung theo yêu cầu chủ dự án: hai cột (khung liên hệ
// bộ phận tuyển dụng dính bên trái, câu hỏi thường gặp dạng mở / đóng bên phải), rồi 3 chi nhánh (BranchList).
// Email, điện thoại, Facebook, YouTube lấy từ .env (VITE_*); trụ sở, website lấy từ công ty. Dòng nào trống thì ẩn.
// Không có form liên hệ, không gửi mail
function Contact() {
  useDocumentTitle('Liên hệ')
  const [company, setCompany] = useState({ address: '', website: '' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ignore = false
    getPublicCompany()
      .then((result) => {
        if (!ignore) {
          setCompany({
            address: (result.data.address || '').trim(),
            website: (result.data.website || '').trim(),
          })
        }
      })
      .catch(() => {
        // Không tải được công ty thì chỉ ẩn dòng trụ sở và website, các dòng khác vẫn hiện
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  // Email, điện thoại là kênh chính: chữ lớn, bấm được (mailto:, tel:)
  const primaryRows = []
  if (CONTACT_EMAIL) {
    primaryRows.push({
      label: 'Email',
      value: (
        <a className={styles.bigLink} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
      ),
    })
  }
  if (CONTACT_PHONE) {
    primaryRows.push({
      label: 'Điện thoại',
      value: (
        <a className={styles.bigLink} href={toTelHref(CONTACT_PHONE)}>
          {CONTACT_PHONE}
        </a>
      ),
    })
  }

  const otherRows = []
  if (WORKING_HOURS.trim()) otherRows.push({ label: 'Giờ làm việc', value: WORKING_HOURS })
  if (company.address) otherRows.push({ label: 'Trụ sở', value: company.address })
  if (company.website) {
    otherRows.push({
      label: 'Website',
      // Chỉ đặt vào href khi là http(s) hợp lệ (utils/webLink.js), dữ liệu lạ hiện dạng chữ
      value: isWebLink(company.website) ? (
        <a className={styles.link} href={company.website} target="_blank" rel="noopener noreferrer">
          {shortWebLink(company.website)}
          <NewTabHint />
        </a>
      ) : (
        company.website
      ),
    })
  }

  // Facebook / YouTube: chỉ hiện khi biến là http(s) hợp lệ (cùng hàm kiểm với liên kết GitHub / LinkedIn, T35m)
  const socials = [
    { label: 'Facebook', href: FACEBOOK_URL },
    { label: 'YouTube', href: YOUTUBE_URL },
  ].filter((item) => isWebLink(item.href))

  let contactBody
  if (loading) {
    contactBody = <Loading text="Đang tải thông tin liên hệ..." />
  } else if (primaryRows.length + otherRows.length === 0) {
    contactBody = <p className={styles.empty}>Hiện chưa có thông tin liên hệ.</p>
  } else {
    contactBody = (
      <>
        {primaryRows.length > 0 && (
          <dl className={styles.primary}>
            {primaryRows.map((row) => (
              <div key={row.label} className={styles.primaryRow}>
                <dt className={styles.term}>{row.label}</dt>
                <dd className={styles.value}>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {otherRows.length > 0 && (
          <dl className={styles.details}>
            {otherRows.map((row) => (
              <div key={row.label}>
                <dt className={styles.term}>{row.label}</dt>
                <dd className={styles.value}>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </>
    )
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Liên hệ"
        description="Bộ phận tuyển dụng hỗ trợ các câu hỏi về tin tuyển dụng, hồ sơ và đơn ứng tuyển của bạn."
      />

      <div className={styles.columns}>
        <section className={styles.contactCard} aria-labelledby="contact-team">
          <h2 id="contact-team" className={styles.cardTitle}>
            Bộ phận tuyển dụng
          </h2>
          {contactBody}
          {socials.length > 0 && (
            <p className={styles.socials}>
              <span className={styles.term}>Theo dõi</span>
              {socials.map((item) => (
                <a key={item.label} className={styles.link} href={item.href} target="_blank" rel="noopener noreferrer">
                  {item.label}
                  <NewTabHint />
                </a>
              ))}
            </p>
          )}
        </section>

        <section className={styles.faqSection} aria-labelledby="contact-faq">
          <h2 id="contact-faq" className={styles.sectionTitle}>
            Câu hỏi thường gặp
          </h2>
          {/* Mỗi câu hỏi mở / đóng bằng details của HTML (bàn phím, trình đọc màn hình dùng được sẵn) */}
          <div className={styles.faq}>
            {FAQ.map((item) => (
              <details key={item.question} className={styles.faqItem}>
                <summary className={styles.question}>{item.question}</summary>
                <p className={styles.answer}>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <section className={styles.section} aria-labelledby="contact-branches">
        <h2 id="contact-branches" className={styles.sectionTitle}>
          Chi nhánh
        </h2>
        <BranchList />
      </section>

      <p className={styles.privacy}>
        Cách hệ thống xử lý và lưu trữ dữ liệu trong CV của bạn được nêu tại trang{' '}
        <Link className={styles.link} to="/privacy">
          Chính sách bảo mật
        </Link>
        .
      </p>
    </div>
  )
}

export default Contact
