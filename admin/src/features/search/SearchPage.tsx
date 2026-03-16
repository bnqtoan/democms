import React, { useState, useEffect } from 'react';
import { Search, Hash, Calendar, User, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import Input from '@/components/ui/Input';
import StatusBadge from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase';

interface SearchResult {
  id: string;
  title: string;
  content_type: string;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  author?: { email: string };
  created_at: string;
  updated_at: string;
  snippet?: string;
  highlight?: string;
}

interface GroupedResults {
  [contentType: string]: SearchResult[];
}

const SearchPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [groupedResults, setGroupedResults] = useState<GroupedResults>({});
  const [loading, setLoading] = useState(false);
  const [searchTime, setSearchTime] = useState(0);
  const searchTimeoutRef = React.useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setGroupedResults({});
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      await performSearch();
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [query]);

  const performSearch = async () => {
    if (!query.trim()) return;

    setLoading(true);
    const startTime = Date.now();

    try {
      // Full-text search using PostgreSQL's tsvector
      const { data, error } = await supabase
        .from('entries')
        .select(`
          id,
          title,
          content_type,
          status,
          data,
          created_at,
          updated_at,
          author:users (
            email
          )
        `)
        .textSearch('fts', query)
        .eq('status', 'published') // Only search published content by default
        .limit(50);

      if (error) throw error;

      const searchResults: SearchResult[] = (data || []).map(entry => {
        // Generate snippet from data
        const snippet = generateSnippet(entry.data, query);
        const highlight = generateHighlight(entry.title, query);

        return {
          id: entry.id,
          title: entry.title,
          content_type: entry.content_type,
          status: entry.status,
          author: entry.author,
          created_at: entry.created_at,
          updated_at: entry.updated_at,
          snippet,
          highlight
        };
      });

      // Group results by content type
      const grouped = searchResults.reduce((acc, result) => {
        if (!acc[result.content_type]) {
          acc[result.content_type] = [];
        }
        acc[result.content_type].push(result);
        return acc;
      }, {} as GroupedResults);

      setResults(searchResults);
      setGroupedResults(grouped);
      setSearchTime(Date.now() - startTime);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateSnippet = (data: any, query: string): string => {
    // Extract text content from data
    const extractText = (obj: any): string[] => {
      const texts: string[] = [];

      if (typeof obj === 'string') {
        texts.push(obj);
      } else if (typeof obj === 'object' && obj !== null) {
        Object.values(obj).forEach(value => {
          texts.push(...extractText(value));
        });
      }

      return texts;
    };

    const allTexts = extractText(data);
    const fullText = allTexts.join(' ');

    // Find the best snippet around query matches
    const queryLower = query.toLowerCase();
    const textLower = fullText.toLowerCase();
    const index = textLower.indexOf(queryLower);

    if (index === -1) {
      return fullText.substring(0, 200) + (fullText.length > 200 ? '...' : '');
    }

    const start = Math.max(0, index - 100);
    const end = Math.min(fullText.length, index + query.length + 100);
    const snippet = fullText.substring(start, end);

    return (start > 0 ? '...' : '') + snippet + (end < fullText.length ? '...' : '');
  };

  const generateHighlight = (text: string, query: string): string => {
    const regex = new RegExp(`(${query})`, 'gi');
    return text.replace(regex, '<mark class="bg-yellow-200">$1</mark>');
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Search</h1>

        <div className="relative">
          <Input
            placeholder="Search your content..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            icon={<Search className="w-5 h-5" />}
            className="text-lg py-3"
            autoFocus
          />
          {loading && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            </div>
          )}
        </div>

        {query && !loading && (
          <div className="mt-4 text-sm text-gray-600">
            Found {results.length} results in {searchTime}ms
          </div>
        )}
      </div>

      {query && !loading && (
        <div className="space-y-8">
          {Object.keys(groupedResults).length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No results found</h3>
              <p className="text-gray-600">
                Try adjusting your search terms or check your spelling.
              </p>
            </div>
          ) : (
            Object.entries(groupedResults).map(([contentType, contentResults]) => (
              <div key={contentType} className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Hash className="w-5 h-5 text-gray-400" />
                  <h2 className="text-lg font-semibold text-gray-900 capitalize">
                    {contentType.replace(/-/g, ' ')}
                  </h2>
                  <span className="text-sm text-gray-500">
                    ({contentResults.length} result{contentResults.length !== 1 ? 's' : ''})
                  </span>
                </div>

                <div className="space-y-4">
                  {contentResults.map((result) => (
                    <div
                      key={result.id}
                      className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <Link
                            to={`/entries/${result.id}`}
                            className="block group"
                          >
                            <h3
                              className="text-lg font-medium text-blue-600 group-hover:text-blue-500 mb-2"
                              dangerouslySetInnerHTML={{ __html: result.highlight || result.title }}
                            />
                          </Link>

                          {result.snippet && (
                            <p className="text-gray-600 mb-3 leading-relaxed">
                              {result.snippet}
                            </p>
                          )}

                          <div className="flex items-center space-x-4 text-sm text-gray-500">
                            <div className="flex items-center space-x-1">
                              <StatusBadge status={result.status} />
                            </div>

                            {result.author && (
                              <div className="flex items-center space-x-1">
                                <User className="w-4 h-4" />
                                <span>{result.author.email}</span>
                              </div>
                            )}

                            <div className="flex items-center space-x-1">
                              <Calendar className="w-4 h-4" />
                              <span>
                                {new Date(result.updated_at).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="ml-4 flex-shrink-0">
                          <Link
                            to={`/entries/${result.id}`}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            <ExternalLink className="w-5 h-5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {!query && (
        <div className="text-center py-12 text-gray-500">
          <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Search your content
          </h3>
          <p className="text-gray-600">
            Enter a search term to find entries across all content types.
          </p>

          <div className="mt-8 max-w-md mx-auto">
            <h4 className="text-sm font-medium text-gray-900 mb-3">Search tips:</h4>
            <div className="text-left space-y-2 text-sm text-gray-600">
              <div>• Use quotes for exact phrases: "product launch"</div>
              <div>• Search includes title and content fields</div>
              <div>• Only published content is searched by default</div>
              <div>• Results are ranked by relevance</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchPage;
