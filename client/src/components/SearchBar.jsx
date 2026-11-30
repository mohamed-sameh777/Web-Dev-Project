import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, X, Users, User as UserIcon } from "lucide-react";
import { searchReddit } from "../services/searchService";
import "./SearchBar.css";

/**
 * Reusable Reddit-style SearchBar component (Member 3).
 * Member 1 can import and mount `<SearchBar />` directly inside `<Navbar />`.
 */
export default function SearchBar({ placeholder = "Search Reddit" }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") || "";

  const [inputValue, setInputValue] = useState(urlQuery);
  const [suggestions, setSuggestions] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef(null);

  // Close suggestions dropdown when clicking outside the search bar
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced quick suggestions while typing (300ms delay avoids spamming API)
  useEffect(() => {
    const trimmed = inputValue.trim();
    if (trimmed.length < 2) {
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await searchReddit({ query: trimmed, type: "all", limit: 4 });
        if (!cancelled) {
          setSuggestions(data);
        }
      } catch {
        if (!cancelled) {
          setSuggestions(null);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [inputValue]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    setDropdownOpen(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleClear = () => {
    setInputValue("");
    setSuggestions(null);
    setDropdownOpen(false);
  };

  const trimmedInput = inputValue.trim();
  const showDropdown =
    dropdownOpen &&
    trimmedInput.length >= 2 &&
    suggestions &&
    ((suggestions.communities && suggestions.communities.length > 0) ||
      (suggestions.users && suggestions.users.length > 0));

  return (
    <div className="search-bar" ref={containerRef}>
      <form className="search-bar__form" onSubmit={handleSubmit} role="search">
        <Search size={17} className="search-bar__icon" aria-hidden="true" />
        <input
          type="search"
          className="search-bar__input"
          placeholder={placeholder}
          aria-label="Search communities and users"
          value={inputValue}
          onFocus={() => setDropdownOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setInputValue(next);
            if (next.trim().length < 2) {
              setSuggestions(null);
            }
            setDropdownOpen(true);
          }}
        />
        {inputValue && (
          <button
            type="button"
            className="search-bar__clear"
            onClick={handleClear}
            aria-label="Clear search"
          >
            <X size={15} />
          </button>
        )}
      </form>

      {showDropdown && (
        <div className="search-bar__dropdown" role="listbox">
          {suggestions.communities?.length > 0 && (
            <div className="search-bar__section">
              <div className="search-bar__section-title">Communities</div>
              {suggestions.communities.map((comm) => (
                <Link
                  key={comm._id}
                  to={`/r/${comm.name}`}
                  className="search-bar__item"
                  onClick={() => setDropdownOpen(false)}
                >
                  <span className="search-bar__badge search-bar__badge--comm">
                    <Users size={13} />
                  </span>
                  <div className="search-bar__item-text">
                    <span className="search-bar__item-name">r/{comm.name}</span>
                    <span className="search-bar__item-sub">
                      {comm.memberCount ?? 0}{" "}
                      {comm.memberCount === 1 ? "member" : "members"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {suggestions.users?.length > 0 && (
            <div className="search-bar__section">
              <div className="search-bar__section-title">People</div>
              {suggestions.users.map((user) => (
                <Link
                  key={user._id}
                  to={`/u/${user.username}`}
                  className="search-bar__item"
                  onClick={() => setDropdownOpen(false)}
                >
                  <span className="search-bar__badge search-bar__badge--user">
                    <UserIcon size={13} />
                  </span>
                  <div className="search-bar__item-text">
                    <span className="search-bar__item-name">
                      u/{user.username}
                    </span>
                    {user.bio && (
                      <span className="search-bar__item-sub">{user.bio}</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}

          <button
            type="button"
            className="search-bar__view-all"
            onClick={() => {
              setDropdownOpen(false);
              navigate(`/search?q=${encodeURIComponent(trimmedInput)}`);
            }}
          >
            <Search size={14} />
            <span>Search all results for &ldquo;{trimmedInput}&rdquo;</span>
          </button>
        </div>
      )}
    </div>
  );
}
