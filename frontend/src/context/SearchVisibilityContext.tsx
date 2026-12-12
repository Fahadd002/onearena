"use client";
import React, { createContext, useContext, useState, useCallback } from "react";
import { useSearch } from "./SearchContext";

type SearchVisibilityContextType = {
  isSearchVisible: boolean;
  setSearchVisible: (visible: boolean) => void;
};

const SearchVisibilityContext = createContext<SearchVisibilityContextType | undefined>(undefined);

export const useSearchVisibility = () => {
  const context = useContext(SearchVisibilityContext);
  if (!context) {
    throw new Error("useSearchVisibility must be used within a SearchVisibilityProvider");
  }
  return context;
};

export const SearchVisibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { hasSearchHandler } = useSearch();
  const [isExplicitlyVisible, setIsSearchVisible] = useState(false);

  const setSearchVisible = useCallback((visible: boolean) => {
    setIsSearchVisible(visible);
  }, []);

  return (
    <SearchVisibilityContext.Provider value={{ isSearchVisible: hasSearchHandler || isExplicitlyVisible, setSearchVisible }}>
      {children}
    </SearchVisibilityContext.Provider>
  );
};