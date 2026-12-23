import { buttonClass } from './buttonClass';

export const Button = ({ children, variant, size, className = '', ...props }) => (
  <button className={`${buttonClass(variant, size)} ${className}`} {...props}>{children}</button>
);
