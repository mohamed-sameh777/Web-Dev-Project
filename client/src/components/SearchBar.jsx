import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Search, X, Users, User as UserIcon } from "lucide-react";
import { searchReddit } from "../services/searchService";
import "./SearchBar.css";

const MAX_QUERY_LENGTH = 100;

export default function SearchBar({ placeholder = "Search Reddit" }) {
  const [searchParams] = useSearchParams();
  const { key } = useLocation();
  return <SearchInput key={key} initialQuery={(searchParams.get("q") || "").trim()} placeholder={placeholder} />;
}

function SearchInput({ initialQuery, placeholder }) {
  const navigate = useNavigate();
  const [inputValue, setInputValue] = useState(initialQuery);
  const [suggestionResult, setSuggestionResult] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const trimmedInput = inputValue.trim();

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

  useEffect(() => {
    if (!dropdownOpen || trimmedInput.length < 2 || trimmedInput.length > MAX_QUERY_LENGTH) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [communityResults, userResults] = await Promise.all(
          ["communities", "users"].map((type) => searchReddit({
            query: trimmedInput,
            type,
            limit: 4,
            signal: controller.signal,
          })),
        );
        if (!controller.signal.aborted) {
          setSuggestionResult({
            query: trimmedInput,
            communities: communityResults.communities,
            users: userResults.users,
          });
        }
      } catch {
        if (!controller.signal.aborted) setSuggestionResult(null);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [dropdownOpen, trimmedInput]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!trimmedInput || trimmedInput.length > MAX_QUERY_LENGTH) return;
    setDropdownOpen(false);
    navigate(`/search?q=${encodeURIComponent(trimmedInput)}`);
  };

  const handleClear = () => {
    setInputValue("");
    setSuggestionResult(null);
    setDropdownOpen(false);
  };

  const suggestions = suggestionResult?.query === trimmedInput ? suggestionResult : null;
  const showDropdown =
    dropdownOpen &&
    trimmedInput.length >= 2 &&
    suggestions &&
    ((suggestions.communities && suggestions.communities.length > 0) ||
      (suggestions.users && suggestions.users.length > 0));

  return (
    <div
      className="search-bar"
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDropdownOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && dropdownOpen) {
          inputRef.current?.focus();
          setDropdownOpen(false);
        }
      }}
    >
      <form className="search-bar__form" onSubmit={handleSubmit} role="search">
        <Search size={17} className="search-bar__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          maxLength={MAX_QUERY_LENGTH}
          className="search-bar__input"
          placeholder={placeholder}
          aria-label="Search communities, people, and posts"
          value={inputValue}
          onFocus={() => setDropdownOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setInputValue(next);
            if (next.trim() !== trimmedInput) setSuggestionResult(null);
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
        <div className="search-bar__dropdown">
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
