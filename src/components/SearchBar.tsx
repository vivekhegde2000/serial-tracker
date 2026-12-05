import { CloseIcon, SearchIcon } from './icons';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="search-bar">
      <SearchIcon className="search-icon" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search name, serial or location"
        aria-label="Search items by name, serial number, or location"
        enterKeyHint="search"
        // The list filters as you type; Enter/"Search" just closes the
        // keyboard so the results are visible.
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {/* Own clear button: the native one is tiny or missing on phones. */}
      {value && (
        <button type="button" className="icon-button search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <CloseIcon width={18} height={18} />
        </button>
      )}
    </div>
  );
}
