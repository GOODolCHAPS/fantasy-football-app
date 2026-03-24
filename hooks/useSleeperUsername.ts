'use client';

import { useCallback, useEffect, useState } from 'react';

export const SLEEPER_USERNAME_STORAGE_KEY = 'ff_selected_username';
export const DEFAULT_SLEEPER_USERNAME = 'goodolchaps';

function sanitizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function getStoredSleeperUsername(): string {
  if (typeof window === 'undefined') return DEFAULT_SLEEPER_USERNAME;
  const stored = window.localStorage.getItem(SLEEPER_USERNAME_STORAGE_KEY);
  return stored ? sanitizeUsername(stored) : DEFAULT_SLEEPER_USERNAME;
}

export function useSleeperUsername() {
  const [username, setUsernameState] = useState(DEFAULT_SLEEPER_USERNAME);

  useEffect(() => {
    setUsernameState(getStoredSleeperUsername());
  }, []);

  useEffect(() => {
    function syncFromStorage() {
      setUsernameState(getStoredSleeperUsername());
    }
    function onStorage(e: StorageEvent) {
      if (e.key === SLEEPER_USERNAME_STORAGE_KEY) syncFromStorage();
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('ff-username-changed', syncFromStorage as EventListener);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('ff-username-changed', syncFromStorage as EventListener);
    };
  }, []);

  const setUsername = useCallback((nextValue: string) => {
    const next = sanitizeUsername(nextValue);
    if (!next) return;
    window.localStorage.setItem(SLEEPER_USERNAME_STORAGE_KEY, next);
    setUsernameState(next);
    window.dispatchEvent(new Event('ff-username-changed'));
  }, []);

  return { username, setUsername };
}
