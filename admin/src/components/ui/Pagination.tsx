import React from 'react';
import Button from './Button';

interface PaginationProps {
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  total?: number;
  currentCount: number;
}

const Pagination: React.FC<PaginationProps> = ({
  hasMore,
  loading,
  onLoadMore,
  total,
  currentCount
}) => {
  return (
    <div className="flex items-center justify-between px-6 py-3 bg-white border-t border-gray-200">
      <div className="flex items-center text-sm text-gray-700">
        Showing {currentCount} {total ? `of ${total}` : ''} results
      </div>

      {hasMore && (
        <Button
          onClick={onLoadMore}
          loading={loading}
          variant="secondary"
          size="sm"
        >
          Load More
        </Button>
      )}
    </div>
  );
};

export default Pagination;