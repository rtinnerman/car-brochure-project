import { useMemo, useRef, useState } from 'react';
import './DropDownList.css';

const DropDownList = ({
  id,
  value,
  onChange,
  options = [],
  placeholder = '-',
  className = '',
  style,
  accentBorderColor,
  accentShadowColor,
  chevronColor,
  optionHoverBackground,
  optionHoverColor,
  renderOption,
  renderValue,
  searchable = false,
  searchPlaceholder = 'Search...',
}) => {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedOption = options.find(option => option.value === value);
  const filteredOptions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!searchable || !query) return options;
    return options.filter(option => (
      String(option.label ?? '').toLowerCase().includes(query)
      || String(option.value ?? '').toLowerCase().includes(query)
    ));
  }, [options, searchable, searchTerm]);
  const displaySelectedOption = selectedOption?.value ? selectedOption : null;
  const selectedLabel = displaySelectedOption?.label ?? placeholder;
  const themeStyle = {
    ...(accentBorderColor ? { '--lt-select-accent-border': accentBorderColor } : {}),
    ...(accentShadowColor ? { '--lt-select-accent-shadow': accentShadowColor } : {}),
    ...(chevronColor ? { '--lt-select-chevron-color': chevronColor } : {}),
    ...(optionHoverBackground ? { '--lt-select-option-hover-bg': optionHoverBackground } : {}),
    ...(optionHoverColor ? { '--lt-select-option-hover-color': optionHoverColor } : {}),
    ...style,
  };

  const commit = (option) => {
    onChange(option.value);
    setOpen(false);
    setActiveIdx(-1);
    setSearchTerm('');
  };

  const openDropdown = () => {
    setOpen(true);
    setActiveIdx(Math.max(0, filteredOptions.findIndex(option => option.value === value)));
    if (searchable) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  };

  const handleKeyDown = (event) => {
    if (!open) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault();
        openDropdown();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIdx(index => Math.min(index + 1, filteredOptions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIdx(index => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && activeIdx >= 0) {
      event.preventDefault();
      if (filteredOptions[activeIdx]) commit(filteredOptions[activeIdx]);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
      setSearchTerm('');
    }
  };

  return (
    <div
      ref={containerRef}
      className={`lt-select-wrap${className ? ` ${className}` : ''}`}
      style={themeStyle}
      onBlur={event => {
        if (!containerRef.current?.contains(event.relatedTarget)) {
          setOpen(false);
          setActiveIdx(-1);
          setSearchTerm('');
        }
      }}
    >
      <div
        id={id}
        className={`lt-select-field${open ? ' lt-select-field--open' : ''}`}
        tabIndex={0}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (open) {
            setOpen(false);
            setActiveIdx(-1);
            setSearchTerm('');
            return;
          }
          openDropdown();
        }}
        onKeyDown={handleKeyDown}
      >
        {displaySelectedOption?.color && (
          <span className="lt-select-color-swatch" style={{ background: displaySelectedOption.color }} />
        )}
        <span className={`lt-select-value${!displaySelectedOption ? ' lt-select-value--placeholder' : ''}`}>
          {displaySelectedOption && renderValue ? renderValue(displaySelectedOption) : selectedLabel}
        </span>
        <svg className={`lt-select-chevron${open ? ' lt-select-chevron--open' : ''}`} viewBox="0 0 24 24">
          <path d="M7 10l5 5 5-5z" />
        </svg>
      </div>
      {open && (
        <ul className="lt-select-dropdown" role="listbox">
          {searchable && (
            <li className="lt-select-search-row" role="presentation">
              <input
                ref={searchInputRef}
                className="lt-select-search-input"
                type="text"
                value={searchTerm}
                onChange={event => {
                  setSearchTerm(event.target.value);
                  setActiveIdx(0);
                }}
                onKeyDown={handleKeyDown}
                onMouseDown={event => event.stopPropagation()}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
            </li>
          )}
          {filteredOptions.length === 0 && (
            <li className="lt-select-empty" role="presentation">No matches</li>
          )}
          {filteredOptions.map((option, index) => (
            <li
              key={option.value}
              className={`lt-chips-option${index === activeIdx ? ' lt-chips-option--active' : ''}${option.value === value ? ' lt-chips-option--selected' : ''}`}
              role="option"
              aria-selected={option.value === value}
              onMouseDown={event => event.preventDefault()}
              onClick={() => commit(option)}
            >
              {option.color && (
                <span className="lt-chips-option-swatch" style={{ background: option.color }} />
              )}
              <span className="lt-chips-option-name">
                {renderOption ? renderOption(option) : option.label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default DropDownList;
