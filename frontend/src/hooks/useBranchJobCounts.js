import { useEffect, useState } from 'react'
import { getJobs } from '../api/job.api'
import { BRANCHES } from '../utils/branches'

// Số vị trí đang tuyển ở từng chi nhánh, cho khối chi nhánh của trang Giới thiệu và Liên hệ.
// Mỗi chi nhánh một lần GET /jobs?location=&limit=1 (chỉ đọc pagination.total); không thêm endpoint.
// Trả về { [branch.key]: số } khi đã tải; null khi đang tải hoặc lỗi (khối chỉ bỏ dòng số, link vẫn dùng được)
export function useBranchJobCounts() {
  const [counts, setCounts] = useState(null)

  useEffect(() => {
    let ignore = false
    Promise.all(
      BRANCHES.map((branch) =>
        getJobs({ page: 1, limit: 1, location: branch.query }).then((result) => [
          branch.key,
          result.data.pagination.total,
        ]),
      ),
    )
      .then((entries) => {
        if (!ignore) setCounts(Object.fromEntries(entries))
      })
      .catch(() => {
        // Không có số thì khối chi nhánh vẫn hiện tên và link
      })
    return () => {
      ignore = true
    }
  }, [])

  return counts
}
