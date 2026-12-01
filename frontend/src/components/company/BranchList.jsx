import { Link } from 'react-router-dom'
import { useBranchJobCounts } from '../../hooks/useBranchJobCounts'
import { BRANCHES, branchJobsPath } from '../../utils/branches'
import styles from './BranchList.module.css'

// Danh sách 3 chi nhánh (trang Giới thiệu, Liên hệ): tên thành phố, địa chỉ (nếu đã điền ở utils/branches.js),
// số vị trí đang tuyển thật (GET /jobs?location=) và link sang trang chủ đã lọc theo chi nhánh.
//   headingLevel: cấp tiêu đề của tên chi nhánh (3 khi nằm dưới một h2)
function BranchList({ headingLevel = 3 }) {
  const counts = useBranchJobCounts()
  const Heading = headingLevel === 2 ? 'h2' : 'h3'

  return (
    <ul className={styles.list}>
      {BRANCHES.map((branch) => {
        const count = counts ? counts[branch.key] : null
        return (
          <li key={branch.key} className={styles.branch}>
            <Heading className={styles.name}>{branch.name}</Heading>
            {branch.address && <p className={styles.address}>{branch.address}</p>}
            <p className={styles.count}>
              {count === null
                ? ' '
                : count > 0
                  ? `${count} vị trí đang tuyển`
                  : 'Chưa có vị trí đang tuyển'}
            </p>
            <Link className={styles.link} to={branchJobsPath(branch)}>
              Xem việc làm tại {branch.name}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default BranchList
