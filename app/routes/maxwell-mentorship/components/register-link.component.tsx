import { linkTargetForHref } from '~/lib/external-link';
import { cn } from '~/lib/utils';

export function RegisterLink({
  href,
  className,
}: {
  href: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target={linkTargetForHref(href)}
      className={cn(
        'inline-flex min-h-11 items-center justify-center rounded-full bg-lemon font-bold text-navy transition duration-150 hover:-translate-y-0.5 hover:shadow-[0_24px_48px_rgba(0,79,113,.24)] motion-reduce:transition-none',
        className,
      )}
    >
      Register Now
    </a>
  );
}
