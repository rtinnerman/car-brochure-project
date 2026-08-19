import Tooltip from '../tooltips/Tooltip';
import './IconButton.css';

const ICON_PATHS = {
  settings: 'M19.43 12.98c.04-.32.07-.65.07-.98s-.02-.66-.07-.98l2.11-1.65c.19-.15.24-.42.12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.28 7.28 0 0 0-1.69-.98L14.5 2.42A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.49.42l-.38 2.65c-.61.24-1.18.56-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46c-.12.22-.07.49.12.64l2.11 1.65c-.04.32-.08.65-.08.98s.03.66.08.98l-2.11 1.65a.5.5 0 0 0-.12.64l2 3.46c.13.22.39.31.61.22l2.49-1c.51.4 1.08.73 1.69.98l.38 2.65c.04.24.25.42.49.42h4c.24 0 .45-.18.49-.42l.38-2.65c.61-.25 1.18-.58 1.69-.98l2.49 1c.22.08.48 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.65zM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5z',
  delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12ZM8 9h8v10H8V9Zm7.5-5-1-1h-5l-1 1H5v2h14V4h-3.5Z',
  filter: 'M3 5h18l-7 8v5l-4 2v-7L3 5Zm4.4 2 4.6 5.25L16.6 7H7.4Z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z',
  info: 'M11 17h2v-6h-2v6Zm0-8h2V7h-2v2Zm1-7a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z',
  eye: 'M12 5c5.2 0 8.4 4.2 9.4 6.3.2.4.2.9 0 1.3C20.4 14.8 17.2 19 12 19s-8.4-4.2-9.4-6.3a1.5 1.5 0 0 1 0-1.3C3.6 9.2 6.8 5 12 5Zm0 2C8 7 5.4 10 4.7 12c.7 2 3.3 5 7.3 5s6.6-3 7.3-5C18.6 10 16 7 12 7Zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm0 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  edit: 'M4 17.25V20h2.75L17.8 8.95l-2.75-2.75L4 17.25ZM19.7 7.05a1 1 0 0 0 0-1.41l-1.34-1.34a1 1 0 0 0-1.41 0l-1.05 1.05 2.75 2.75 1.05-1.05Z',
  save: 'M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4ZM12 19a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM6 8V5h9v3H6Z',
  link: 'M3.9 12a5 5 0 0 1 5-5h4v2h-4a3 3 0 0 0 0 6h4v2h-4a5 5 0 0 1-5-5Zm5.1 1h6v-2H9v2Zm2-6h4a5 5 0 0 1 0 10h-4v-2h4a3 3 0 0 0 0-6h-4V7Z',
  unlink: 'm3.3 2.6 18 18-1.4 1.4-3.6-3.6c-.42.11-.85.16-1.3.16h-4v-2h4l-2-2H9v-2h2.9l-2-2H9a3 3 0 0 0 0 6h1v2H9A5 5 0 0 1 9 8h.9l-2-2H8.9a5 5 0 0 0-5 5c0 1.5.66 2.85 1.7 3.77L1.9 4l1.4-1.4ZM15 8h-1.1l2 2h.1a3 3 0 0 1 2.83 4L20.4 15.57A5 5 0 0 0 15 8Z',
  reset: 'M12 5V2L7 7l5 5V8c2.76 0 5 2.24 5 5a5 5 0 0 1-8.54 3.54l-1.42 1.42A7 7 0 0 0 19 13c0-3.86-3.14-7-7-7Z',
  moveUp: 'M7.41 14.59 12 10l4.59 4.59L18 13.17l-6-6-6 6 1.41 1.42Z',
  moveDown: 'm7.41 9.41 4.59 4.59 4.59-4.59L18 10.83l-6 6-6-6 1.41-1.42Z',
  dragHandle: 'M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  help: 'M11 18h2v-2h-2v2Zm1-16a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm0-14a3.25 3.25 0 0 0-3.35 3.15h2A1.28 1.28 0 0 1 12 8c.76 0 1.35.5 1.35 1.22 0 .7-.43 1.08-1.34 1.62-1.16.68-1.91 1.45-1.91 3.16h1.9c0-.98.32-1.35 1.21-1.88 1.07-.63 2.14-1.42 2.14-2.95C15.35 7.38 13.9 6 12 6Z',
};

const normalizeTooltipOrientation = (value) => {
  const normalized = String(value || '').toLowerCase();
  if (normalized === 'above') return 'top';
  if (normalized === 'below') return 'bottom';
  if (['top', 'bottom', 'left', 'right'].includes(normalized)) return normalized;
  return 'bottom';
};

const IconButton = ({
  icon = 'settings',
  label,
  title,
  tone = 'neutral',
  size = 'md',
  width,
  height,
  position,
  tooltip,
  tooltipOrientation = 'bottom',
  tooltipDelay = 1,
  className = '',
  children,
  style,
  ...buttonProps
}) => {
  const iconPath = ICON_PATHS[icon] ?? ICON_PATHS.settings;
  const accessibleLabel = label || title || icon;
  const hasVisibleLabel = Array.isArray(children)
    ? children.some(child => child !== null && child !== undefined && child !== false && child !== '')
    : children !== null && children !== undefined && children !== false && children !== '';
  const toCssSize = (value) => (typeof value === 'number' ? `${value}px` : value);
  const buttonWidth = toCssSize(width ?? height);
  const buttonHeight = toCssSize(height ?? width);
  const buttonStyle = {
    ...style,
    ...(buttonWidth ? { '--icon-button-width': buttonWidth } : {}),
    ...(buttonHeight ? { '--icon-button-height': buttonHeight } : {}),
    ...(buttonWidth ? { width: buttonWidth, minWidth: buttonWidth } : {}),
    ...(buttonHeight ? { height: buttonHeight } : {}),
    ...(position ? { position } : {}),
  };

  const button = (
    <button
      type="button"
      aria-label={accessibleLabel}
      title={title}
      className={`icon-button icon-button--${tone} icon-button--${size} ${hasVisibleLabel ? 'icon-button--with-label' : 'icon-button--icon-only'}${className ? ` ${className}` : ''}`}
      style={buttonStyle}
      {...buttonProps}
    >
      <svg className="icon-button__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={iconPath} />
      </svg>
      {children && <span className="icon-button__label">{children}</span>}
    </button>
  );

  if (!tooltip) return button;

  const tooltipProps = typeof tooltip === 'string'
    ? { text: tooltip }
    : typeof tooltip === 'object'
      ? tooltip
      : { text: accessibleLabel };

  const normalizedTooltipProps = {
    ...tooltipProps,
    placement: normalizeTooltipOrientation(tooltipProps.placement ?? tooltipOrientation),
    delay: tooltipProps.delay ?? tooltipDelay,
  };

  return (
    <Tooltip {...normalizedTooltipProps}>
      {button}
    </Tooltip>
  );
};

export default IconButton;
