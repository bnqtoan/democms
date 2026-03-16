import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Filter, MoreHorizontal, Archive, Trash2, Eye } from 'lucide-react';
import Button from '@/components/ui/Button';
import DataTable from '@/components/ui/DataTable';
import Pagination from '@/components/ui/Pagination';
import StatusBadge from '@/components/ui/StatusBadge';
import { useEntries } from '@/hooks/useEntries';
import { useBulkEntries } from '@/hooks/useBulkEntries';
import { useContentTypes } from '@/hooks/useContentTypes';

interface Entry {
  id: string;
  title: string;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  content_type: string;
  author?: { email: string };
  created_at: string;
  updated_at: string;
}

const EntryList: React.FC = () => {
  const [selectedRows, setSelectedRows] = useState(new Set<string>());
  const [filters, setFilters] = useState({
    status: '',
    content_type: '',
    date_from: '',
    date_to: ''
  });
  const [showFilters, setShowFilters] = useState(false);

  const { entries, loading, hasMore, loadMore, totalCount } = useEntries(filters);
  const { contentTypes } = useContentTypes();
  const { bulkUpdateStatus, bulkDelete } = useBulkEntries();

  const columns = [
    {
      key: 'title' as keyof Entry,
      label: 'Title',
      sortable: true,
      render: (value: string, row: Entry) => (
        <div>
          <Link
            to={`/entries/${row.id}`}
            className="font-medium text-blue-600 hover:text-blue-500"
          >
            {value}
          </Link>
          <div className="text-sm text-gray-500 mt-1">
            {row.content_type}
          </div>
        </div>
      )
    },
    {
      key: 'status' as keyof Entry,
      label: 'Status',
      render: (value: Entry['status']) => <StatusBadge status={value} />
    },
    {
      key: 'author' as keyof Entry,
      label: 'Author',
      render: (value: Entry['author']) => (
        <span className="text-sm text-gray-600">
          {value?.email || 'Unknown'}
        </span>
      )
    },
    {
      key: 'updated_at' as keyof Entry,
      label: 'Modified',
      sortable: true,
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleDateString()}
        </span>
      )
    },
    {
      key: 'id' as keyof Entry,
      label: 'Actions',
      render: (_: string, row: Entry) => (
        <div className="flex items-center space-x-1">
          <Link to={`/entries/${row.id}`}>
            <Button variant="ghost" size="sm">
              <Eye className="w-4 h-4" />
            </Button>
          </Link>
          <Button variant="ghost" size="sm">
            <MoreHorizontal className="w-4 h-4" />
          </Button>
        </div>
      )
    }
  ];

  const handleRowSelect = (id: string, selected: boolean) => {
    setSelectedRows(prev => {
      const newSet = new Set(prev);
      if (selected) {
        newSet.add(id);
      } else {
        newSet.delete(id);
      }
      return newSet;
    });
  };

  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      setSelectedRows(new Set(entries.map(entry => entry.id)));
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleBulkAction = async (action: 'publish' | 'archive' | 'delete') => {
    const entryIds = Array.from(selectedRows);

    if (action === 'delete') {
      if (confirm(`Are you sure you want to delete ${entryIds.length} entries?`)) {
        await bulkDelete(entryIds);
        setSelectedRows(new Set());
      }
    } else {
      const status = action === 'publish' ? 'published' : 'archived';
      await bulkUpdateStatus(entryIds, status);
      setSelectedRows(new Set());
    }
  };

  return (
    <div className="p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Entries</h1>
            <p className="mt-1 text-sm text-gray-600">
              Manage your content entries across all content types.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="secondary"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </Button>
            <Link to="/entries/new">
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Create Entry
              </Button>
            </Link>
          </div>
        </div>

        {showFilters && (
          <div className="mt-6 bg-white rounded-lg border border-gray-200 p-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
                >
                  <option value="">All statuses</option>
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Content Type
                </label>
                <select
                  value={filters.content_type}
                  onChange={(e) => setFilters(prev => ({ ...prev, content_type: e.target.value }))}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
                >
                  <option value="">All types</option>
                  {contentTypes.map(ct => (
                    <option key={ct.slug} value={ct.slug}>
                      {ct.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={filters.date_from}
                  onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={filters.date_to}
                  onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {selectedRows.size > 0 && (
          <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-blue-900">
                {selectedRows.size} entries selected
              </span>
              <div className="flex items-center space-x-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleBulkAction('publish')}
                >
                  Publish
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleBulkAction('archive')}
                >
                  <Archive className="w-4 h-4 mr-1" />
                  Archive
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleBulkAction('delete')}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow">
        {loading && entries.length === 0 ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={entries}
              selectable
              selectedRows={selectedRows}
              onRowSelect={handleRowSelect}
              onSelectAll={handleSelectAll}
              getRowId={(row) => row.id}
              emptyMessage="No entries found. Create your first entry to get started."
            />
            <Pagination
              hasMore={hasMore}
              loading={loading}
              onLoadMore={loadMore}
              total={totalCount}
              currentCount={entries.length}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default EntryList;