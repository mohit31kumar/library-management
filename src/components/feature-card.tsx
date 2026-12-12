import Link from "next/link";

type FeatureCardProps = {
  number: string;
  title: string;
  description: string;
  phase: string;
  href?: string;
};

export function FeatureCard({ number, title, description, phase, href }: FeatureCardProps) {
  const content = (
    <>
      <div className="mb-10 flex items-start justify-between gap-4">
        <span className="text-sm font-semibold text-accent/80">{number}</span>
        <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-muted">{phase}</span>
      </div>
      <h2 className="text-xl font-semibold tracking-tight text-white">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
      <span aria-hidden="true" className="mt-8 inline-flex text-accent">↗</span>
    </>
  );

  const className = "block rounded-2xl border border-stroke bg-surface/80 p-6 transition hover:border-accent/40 hover:bg-white/[.07] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

  return href ? <Link href={href} className={className}>{content}</Link> : <div className={className}>{content}</div>;
}
