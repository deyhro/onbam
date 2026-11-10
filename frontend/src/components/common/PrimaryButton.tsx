/**
 * [components/common/PrimaryButton.tsx] 주요 버튼
 * - '다음', '시작하기', '제출하기' 등 화면 하단의 큰 버튼
 * - variant: primary(기본, 남색) / accent(달빛 노랑) / ghost(배경 없는 보조 버튼)
 */
import type { ButtonHTMLAttributes } from 'react'
import styles from './PrimaryButton.module.css'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'ghost'
}

export default function PrimaryButton({ variant = 'primary', className = '', type = 'button', ...rest }: Props) {
  const variantClass = variant === 'primary' ? '' : styles[variant]
  return <button type={type} className={`${styles.button} ${variantClass} ${className}`} {...rest} />
}
