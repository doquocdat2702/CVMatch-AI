import { APPLICATION_STATUS_LABEL } from '../../utils/labels'
import styles from './ApplicationProgress.module.css'

// Đơn đi 3 bước: Đã ứng tuyển -> Đang xem xét -> Kết quả (Đã chấp nhận / Đã từ chối)
const STEP_OF_STATUS = { APPLIED: 1, REVIEWING: 2, ACCEPTED: 3, REJECTED: 3 }
const RESULT_STEP = 3

const STEPS = [
  { index: 1, label: APPLICATION_STATUS_LABEL.APPLIED },
  { index: 2, label: APPLICATION_STATUS_LABEL.REVIEWING },
  { index: RESULT_STEP, label: 'Kết quả' },
]

// Nhãn phụ dưới tên bước (W9B)
const STATE_LABEL = { done: 'Đã qua', current: 'Trạng thái hiện tại', upcoming: 'Sắp tới' }

// W9B: tiến trình đơn ứng tuyển dạng bước ngang, dùng cho cả ứng viên (Đơn ứng tuyển) và HR (hộp đối chiếu
// của một đơn). Bước đã qua: vòng xanh lá có dấu tích; bước hiện tại: vòng Xanh mực có số, chữ đậm;
// bước sắp tới: vòng nền Nền viền Viền có số, chữ Chì. Mỗi bước có nhãn phụ bằng chữ nên không phụ thuộc màu.
// Bước 3 khi đã tới hiện đúng kết quả (Đã chấp nhận / Đã từ chối), chưa tới thì "Kết quả". Vòng tròn của
// bước hiện tại luôn Xanh mực, kể cả khi bị từ chối: màu kết quả nằm ở Badge trạng thái (T35f)
function ApplicationProgress({ status }) {
  const step = STEP_OF_STATUS[status] || 1

  return (
    <ol className={styles.progress} aria-label="Tiến trình đơn ứng tuyển">
      {STEPS.map(({ index, label }) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'upcoming'
        const name = index === RESULT_STEP && step === RESULT_STEP ? APPLICATION_STATUS_LABEL[status] || label : label
        return (
          <li
            key={index}
            className={`${styles.step} ${styles[state]}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className={styles.marker} aria-hidden="true">
              {state === 'done' ? (
                <svg className={styles.tick} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              ) : (
                index
              )}
            </span>
            <span className={styles.text}>
              <span className={styles.name}>{name}</span>
              <span className={styles.state}>{STATE_LABEL[state]}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default ApplicationProgress
