import { useLayoutEffect, useRef, useState } from 'react'
import styles from './SkillTags.module.css'

// Hàng nhãn kỹ năng chính của một tin (T35j): tên Skill do API trả (job.skills, Bắt buộc trước, tối đa 5).
//   max: số nhãn hiện tối đa, phần còn lại gộp thành "+n" (thẻ tin dùng 4); không truyền thì hiện hết
//   label: tên danh sách cho trình đọc màn hình
//   singleLine (W11): giữ MỘT hàng. Đo bề ngang thật: chỉ hiện các nhãn trọn vẹn vừa hàng (tối đa max), nhãn không vừa
//   gộp vào "+n", để không có nhãn bị cắt còn "E...". Nhãn đầu dài hơn cả hàng thì mới rút gọn bằng "..."
function SkillTags({ skills, max, label = 'Kỹ năng chính', singleLine = false }) {
  const listRef = useRef(null)
  const probeRef = useRef(null)
  const list = skills || []
  const shown = max ? list.slice(0, max) : list
  // Số nhãn đang vừa hàng (chỉ dùng khi singleLine); mặc định hiện hết số nhãn cho phép
  const [fit, setFit] = useState(shown.length)

  useLayoutEffect(() => {
    if (!singleLine || !listRef.current || shown.length === 0) return undefined
    const ul = listRef.current
    function measure() {
      const tags = Array.from(ul.querySelectorAll('[data-skill]'))
      const gap = parseFloat(getComputedStyle(ul).columnGap) || 0
      const available = ul.clientWidth
      const probeWidth = probeRef.current ? probeRef.current.offsetWidth : 0
      let next = 1
      for (let count = tags.length; count >= 1; count -= 1) {
        let total = tags.slice(0, count).reduce((sum, tag) => sum + tag.offsetWidth, 0) + gap * (count - 1)
        if (list.length > count) total += gap + probeWidth
        if (total <= available) {
          next = count
          break
        }
      }
      setFit(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(ul)
    return () => observer.disconnect()
  }, [singleLine, shown.length, list.length])

  if (list.length === 0) return null
  const visible = singleLine ? fit : shown.length
  const rest = list.length - visible

  return (
    <ul ref={listRef} className={singleLine ? `${styles.tags} ${styles.singleLine}` : styles.tags} aria-label={label}>
      {shown.map((skill, index) => {
        // Nhãn không vừa hàng vẫn nằm trong DOM để đo, nhưng ẩn hẳn (kể cả với trình đọc màn hình)
        const hidden = singleLine && index >= visible
        return (
          <li
            key={skill}
            data-skill={singleLine ? '' : undefined}
            className={hidden ? `${styles.tag} ${styles.measureOnly}` : styles.tag}
            aria-hidden={hidden || undefined}
            title={singleLine ? skill : undefined}
          >
            {skill}
          </li>
        )
      })}
      {rest > 0 && (
        <li className={`${styles.tag} ${styles.more}`}>
          +{rest}
          <span className={styles.srOnly}> kỹ năng khác</span>
        </li>
      )}
      {/* Mẫu đo bề rộng ô "+n" lớn nhất, không hiện */}
      {singleLine && (
        <li ref={probeRef} className={`${styles.tag} ${styles.more} ${styles.measureOnly}`} aria-hidden="true">
          +{list.length}
        </li>
      )}
    </ul>
  )
}

export default SkillTags
