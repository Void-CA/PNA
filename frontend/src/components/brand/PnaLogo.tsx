interface PnaLogoProps {
  className?: string;
}

export function PnaLogo({ className = 'h-9 w-9' }: PnaLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="PNA"
    >
      <rect width="64" height="64" rx="15" fill="#4f46e5" />
      <path
        fill="#ffffff"
        fillRule="evenodd"
        d="M18.5 48.5V15.5h14.2c7.8 0 13.1 4.6 13.1 11.6 0 7-5.3 11.7-13.1 11.7h-6.9v9.7h-7.3Zm7.3-16.1h6.6c3.4 0 5.6-1.7 5.6-4.7 0-3-2.2-4.7-5.6-4.7h-6.6v9.4Z"
      />
      <rect x="38.2" y="43.5" width="4.1" height="8.1" rx="1.4" fill="#99f6e4" />
      <rect x="44.1" y="39.5" width="4.1" height="12.1" rx="1.4" fill="#5eead4" />
      <rect x="50" y="35.5" width="4.1" height="16.1" rx="1.4" fill="#ccfbf1" />
    </svg>
  );
}
