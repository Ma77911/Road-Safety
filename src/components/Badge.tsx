import type { BadgeVariant } from '../types';
import { tr, useLang } from '../i18n';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: 'bg-[#eaf7ef] text-[#217a4d]',
  warning: 'bg-[#fff4d6] text-[#8a6000]',
  danger: 'bg-[#fdedea] text-[#b13d31]',
  neutral: 'bg-[#eff2f6] text-[#536174]',
  info: 'bg-[#e8f1ff] text-[#1d5bbf]',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  const isAr = useLang() === 'ar';
  const content = typeof children === 'string' ? tr(children, isAr) : children;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-[13px] text-[11px] font-medium leading-[1.4] whitespace-nowrap ${variantStyles[variant]} ${className}`}
    >
      {content}
    </span>
  );
}
