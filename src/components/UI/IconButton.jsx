/** A button that shows only an icon. The label names it for screen readers and appears on hover. */
export const IconButton = ({ icon: Icon, label, danger, className = '', ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised disabled:opacity-50 ${danger ? 'hover:text-danger' : 'hover:text-accent'} ${className}`}
    {...props}
  >
    <Icon size={18} aria-hidden="true" />
  </button>
);
