// Chi nhánh tuyển dụng: dùng cho hàng lọc "Chi nhánh" ở trang chủ và khối chi nhánh ở trang Giới thiệu, Liên hệ.
// Không thêm bảng / trường DB: lọc bằng tham số location có sẵn của GET /jobs (khớp MỘT PHẦN địa điểm của tin,
// job.service.js), nên tin cần ghi địa điểm có tên thành phố, ví dụ "Hà Nội", "TP. Hồ Chí Minh".
//   name:    tên hiện trên giao diện
//   query:   chuỗi gửi lên ?location= (cũng là giá trị trên URL trang chủ)
//   address: địa chỉ văn phòng chi nhánh. TODO(chủ dự án): điền địa chỉ thật; để trống thì trang ẩn dòng địa chỉ
export const BRANCHES = [
  { key: 'ha-noi', name: 'Hà Nội', query: 'Hà Nội', address: '' },
  { key: 'da-nang', name: 'Đà Nẵng', query: 'Đà Nẵng', address: '' },
  { key: 'ho-chi-minh', name: 'TP. Hồ Chí Minh', query: 'Hồ Chí Minh', address: '' },
]

// Chi nhánh theo giá trị ?location= trên URL; giá trị khác danh sách thì không lọc (null)
export function findBranch(query) {
  return BRANCHES.find((branch) => branch.query === query) || null
}

// Đường dẫn trang chủ đã lọc theo chi nhánh
export function branchJobsPath(branch) {
  return `/?location=${encodeURIComponent(branch.query)}`
}
