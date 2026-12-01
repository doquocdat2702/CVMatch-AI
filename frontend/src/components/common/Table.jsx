import styles from './Table.module.css'

const ALIGN_CLASS = { right: styles.alignRight, center: styles.alignCenter }

// columns: [{ key, title, align: 'left' | 'right' | 'center', render: (row, index) => nội dung ô }]
//   không có render thì hiện row[key]; cột số, cột ngày, cột thao tác dùng align 'right'
// data: mảng bản ghi; rowKey: tên trường làm key của hàng (mặc định 'id')
//
// W9B (khu HR / Admin), các prop tùy chọn; không truyền thì bảng giữ nguyên như trước (bảng phía ứng viên không đổi):
//   panel: đặt cả thanh công cụ + bảng trong một khung kiểu Panel (nền Giấy, viền, bo góc, bóng)
//   toolbar: ô tìm / bộ lọc có sẵn của trang, nằm bên trái thanh công cụ ngay trên bảng
//   summary: chữ bên phải thanh công cụ, vd "Hiển thị 10 trong 96"
//   empty: { title, text, action } khi không có dòng nào: khối canh giữa gồm một dòng đậm nói rõ trạng thái,
//     một dòng Chì gợi ý việc tiếp theo, và nút / link hành động (nếu có) thay cho dòng "Chưa có dữ liệu"
function Table({ columns, data, rowKey = 'id', emptyText = 'Chưa có dữ liệu', panel = false, toolbar, summary, empty }) {
  const rows = data || []
  const showEmptyBlock = rows.length === 0 && empty

  const table = showEmptyBlock ? (
    <div className={styles.emptyBlock} role="status">
      <p className={styles.emptyTitle}>{empty.title}</p>
      {empty.text && <p className={styles.emptyText}>{empty.text}</p>}
      {empty.action && <div className={styles.emptyAction}>{empty.action}</div>}
    </div>
  ) : (
    // Bảng rộng hơn màn hình thì cuộn ngang trong khung, không cuộn cả trang
    <div className={panel ? `${styles.wrapper} ${styles.flush}` : styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={ALIGN_CLASS[column.align]}>
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className={styles.empty} colSpan={columns.length}>
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={row[rowKey] ?? index}>
                {columns.map((column) => (
                  <td key={column.key} className={ALIGN_CLASS[column.align]}>
                    {column.render ? column.render(row, index) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )

  if (!panel) return table

  return (
    <section className={styles.panel}>
      {(toolbar || summary) && (
        <div className={styles.toolbar}>
          <div className={styles.toolbarFilters}>{toolbar}</div>
          {summary && (
            <p className={styles.summary} role="status">
              {summary}
            </p>
          )}
        </div>
      )}
      {table}
    </section>
  )
}

export default Table
