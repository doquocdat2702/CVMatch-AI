import { Link } from 'react-router-dom'
import { formatPostedAt } from '../../utils/format'
import { salaryText, summarizeJobDescription } from '../../utils/jobText'
import Badge from '../common/Badge'
import CoverageBar from '../matching/CoverageBar'
import SkillTags from './SkillTags'
import styles from './JobCard.module.css'

// Thẻ một tin tuyển dụng (T35f), dùng ở trang chủ và mục "Vị trí khác đang tuyển" của trang chi tiết tin.
// Cả thẻ bấm được nhưng chỉ có MỘT link: link ở tiêu đề phủ kín thẻ bằng ::after, tên link chính là tên tin.
// W11: bỏ ô logo của W5 (mọi thẻ cùng một chữ cái, không mang thông tin); rê chuột hiện vạch dọc 3px Xanh mực ở mép
// trái. Tiêu đề chiếm trọn bề ngang, nhãn kỹ năng một hàng (tối đa 4 + "+n"), đoạn đầu JD 2 dòng, hàng cuối mức lương +
// địa điểm + ngày đăng.
//   job: { id, title, location, salary, description, createdAt, skills }; applied: ứng viên đã nộp đơn tin này
//   headingLevel: 2 ở trang chủ, 3 khi thẻ nằm dưới một h2 (trang chi tiết tin)
//   to: đích của link (mặc định /jobs/:id; tab Gợi ý mở trang chi tiết đối chiếu như trước)
//   coverage: { supported, total, coverage } chỉ tab Gợi ý truyền (API gợi ý), hiện dòng "x/y yêu cầu có bằng chứng"
// Icon chức năng của hàng cuối (W6): SVG viết tay 16px, nét theo màu chữ (currentColor), chỉ trang trí cho chữ đi
// kèm nên aria-hidden. CSS chỉ cho hiện trong SiteLayout
const ICON_PROPS = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

function SalaryIcon() {
  return (
    <svg className={styles.icon} {...ICON_PROPS}>
      <rect x="1.75" y="4" width="12.5" height="8" rx="1.5" />
      <circle cx="8" cy="8" r="1.75" />
      <path d="M4 6.5v3M12 6.5v3" />
    </svg>
  )
}

function LocationIcon() {
  return (
    <svg className={styles.icon} {...ICON_PROPS}>
      <path d="M8 14.25s4.5-4.1 4.5-7.75a4.5 4.5 0 0 0-9 0c0 3.65 4.5 7.75 4.5 7.75z" />
      <circle cx="8" cy="6.5" r="1.5" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg className={styles.icon} {...ICON_PROPS}>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75V8l2.25 1.5" />
    </svg>
  )
}

function JobCard({ job, applied = false, headingLevel = 2, to, coverage }) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  const summary = summarizeJobDescription(job.description)

  return (
    <li className={styles.card}>
      <div className={styles.body}>
        <Heading className={styles.title}>
          <Link className={styles.link} to={to || `/jobs/${job.id}`}>
            {job.title}
          </Link>
        </Heading>
        <SkillTags skills={job.skills} max={4} singleLine />
        {summary && <p className={styles.summary}>{summary}</p>}
        {coverage &&
          (coverage.total > 0 ? (
            <CoverageBar size="sm" supported={coverage.supported} total={coverage.total} coverage={coverage.coverage} />
          ) : (
            <p className={styles.noRequirement}>Tin chưa có yêu cầu để đối chiếu.</p>
          ))}
        {/* Hàng cuối: mức lương (trống thì "Thỏa thuận"), địa điểm, thời gian đăng */}
        <div className={styles.footer}>
          {/* Tin thiếu chi tiết (tab Gợi ý khi GET /jobs lỗi) không có trường salary / createdAt: ẩn mục đó */}
          {'salary' in job && (
            <span className={`${styles.metaItem} ${styles.salary}`}>
              <SalaryIcon />
              <span>
                <span className={styles.srOnly}>Mức lương: </span>
                {salaryText(job.salary)}
              </span>
            </span>
          )}
          {job.location && (
            <span className={`${styles.metaItem} ${styles.meta}`}>
              <LocationIcon />
              {job.location}
            </span>
          )}
          {job.createdAt && (
            <span className={`${styles.metaItem} ${styles.posted}`}>
              <ClockIcon />
              {formatPostedAt(job.createdAt)}
            </span>
          )}
          {applied && <Badge status="APPLIED">Đã ứng tuyển</Badge>}
        </div>
      </div>
    </li>
  )
}

export default JobCard
