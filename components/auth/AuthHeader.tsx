interface Props {
  eyebrow: string;
  title: string;
  subtitle: string;
}

export function AuthHeader({ eyebrow, title, subtitle }: Props) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h1 className="text-3xl font-black tracking-tight text-slate-900">{title}</h1>
      <p className="text-base text-slate-600">{subtitle}</p>
    </div>
  );
}
