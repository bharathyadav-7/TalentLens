const VARIANTS = {
  default: 'glass-surface',
  subtle: 'glass-surface-subtle',
  interactive: 'glass-surface-interactive',
};

const PADDINGS = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

export function Card({
  as: Component = 'div',
  variant = 'default',
  padding = 'md',
  className = '',
  children,
  ...props
}) {
  return (
    <Component
      className={`${VARIANTS[variant] || VARIANTS.default} ${PADDINGS[padding] ?? PADDINGS.md} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
