export default function BrandLogo({ className = "brand-logo" }: { className?: string }) {
  return (
    <img
      className={className}
      src={`${import.meta.env.BASE_URL}ichamba-logo.png`}
      alt="iChamba"
      decoding="async"
    />
  );
}
