import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, FileText, Hash } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface SearchResult {
  id: string;
  title: string;
  content_type: string;
  snippet?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('entries')
          .select('id, title, content_type, data')
          .textSearch('title', query)
          .limit(10);

        if (!error && data) {
          setResults(data.map(entry => ({
            id: entry.id,
            title: entry.title,
            content_type: entry.content_type,
            snippet: entry.data?.excerpt || ''
          })));
        }
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      onNavigate(`/entries/${results[selectedIndex].id}`);
      onClose();
    }
  };

  const handleResultClick = (result: SearchResult) => {
    onNavigate(`/entries/${result.id}`);
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-start justify-center min-h-screen px-4 pt-20">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-25" onClick={onClose} />
        <div className="relative w-full max-w-lg bg-white rounded-lg shadow-xl">
          <div className="flex items-center px-4 py-3 border-b border-gray-200">
            <Search className="w-5 h-5 text-gray-400 mr-3" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search entries..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 outline-none text-sm"
            />
            <kbd className="px-2 py-1 text-xs text-gray-500 bg-gray-100 rounded">
              ESC
            </kbd>
          </div>

          {query && (
            <div className="max-h-96 overflow-y-auto">
              {loading ? (
                <div className="px-4 py-8 text-center text-gray-500">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                </div>
              ) : results.length > 0 ? (
                <div className="py-2">
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Entries
                  </div>
                  {results.map((result, index) => (
                    <button
                      key={result.id}
                      onClick={() => handleResultClick(result)}
                      className={`
                        w-full px-4 py-3 text-left hover:bg-gray-50 flex items-start
                        ${index === selectedIndex ? 'bg-blue-50' : ''}
                      `}
                    >
                      <FileText className="w-4 h-4 text-gray-400 mr-3 mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm text-gray-900 truncate">
                          {result.title}
                        </div>
                        <div className="flex items-center mt-1">
                          <Hash className="w-3 h-3 text-gray-400 mr-1" />
                          <span className="text-xs text-gray-500">{result.content_type}</span>
                        </div>
                        {result.snippet && (
                          <div className="text-xs text-gray-500 mt-1 line-clamp-2">
                            {result.snippet}
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-8 text-center text-gray-500">
                  No results found for "{query}"
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CommandPalette;