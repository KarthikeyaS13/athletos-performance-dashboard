const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent/90',
  secondary: 'border border-line bg-surface text-ink hover:bg-raised',
  danger: 'bg-danger text-white hover:bg-danger/90',
  ghost: 'text-muted hover:bg-raised hover:text-accent',
};

const SIZES = { sm: 'px-4 py-2 text-sm', md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3.5 text-base' };

export const buttonClass = (variant = 'primary', size = 'md') => `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;
