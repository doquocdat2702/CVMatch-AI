import { Outlet } from 'react-router-dom'
import Breadcrumb from './Breadcrumb'
import Header from './Header'
import Sidebar from './Sidebar'
import styles from './MainLayout.module.css'

// Khung chung cho các trang sau khi đăng nhập: Header trên cùng, Sidebar bên trái,
// trang con hiển thị tại <Outlet /> trong vùng nội dung
function MainLayout() {
  return (
    // W9B: data-layout="main" để Panel / bảng / form chỉ đổi kiểu trong khu HR / Admin, SiteLayout không đổi
    <div className={styles.layout} data-layout="main">
      <Header />
      <div className={styles.body}>
        <Sidebar />
        <main className={styles.content}>
          <div className={styles.inner}>
            <Breadcrumb />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

export default MainLayout
