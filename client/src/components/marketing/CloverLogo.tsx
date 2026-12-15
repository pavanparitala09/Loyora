import { cn } from '@/lib/cn';

export interface CloverLogoProps {
  className?: string;
  leafColor?: string;
  accentColor?: string;
}

export function CloverLogo({
  className,
  leafColor = '#111111',
  accentColor = '#B8F000',
}: CloverLogoProps) {
  return (
    <svg
      viewBox="0 0 28 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-[29px] w-[28px] shrink-0', className)}
      aria-hidden="true"
    >
      <path
        d="M13.5 13.5C13.5 9.2 10.6 3.5 6.8 3.5C3.9 3.5 2.5 5.8 2.5 8.1C2.5 11.7 8.4 13.5 13.5 13.5Z"
        fill={leafColor}
      />
      <path
        d="M14.5 13.5C14.5 9.2 17.4 3.5 21.2 3.5C24.1 3.5 25.5 5.8 25.5 8.1C25.5 11.7 19.6 13.5 14.5 13.5Z"
        fill={leafColor}
      />
      <path
        d="M13.5 14.5C9.2 14.5 2.5 16.3 2.5 19.9C2.5 22.2 3.9 24.5 6.8 24.5C10.6 24.5 13.5 18.8 13.5 14.5Z"
        fill={leafColor}
      />
      <path
        d="M14.5 14.5C19.6 14.5 25.5 16.3 25.5 19.9C25.5 22.2 24.1 24.5 21.2 24.5C17.4 24.5 14.5 18.8 14.5 14.5Z"
        fill={accentColor}
      />
      <path
        d="M14 14.5C14.3 19.5 15.6 24.2 18.4 28.5"
        stroke={leafColor}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
