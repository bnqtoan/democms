import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import DataTable from '@/components/ui/DataTable';
import { useContentTypes } from '@/hooks/useContentTypes';

interface ContentType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  fields: any[];
  created_at: string;
  updated_at: string;
}

const ContentTypeList: React.FC = () => {
  const { contentTypes, loading, deleteContentType } = useContentTypes();

  const columns = [
    {
      key: 'name' as keyof ContentType,
      label: 'Name',
      sortable: true,
      render: (value: string, row: ContentType) => (
        <div>
          <Link
            to={`/content-types/${row.id}`}
            className="font-medium text-blue-600 hover:text-blue-500"
          >
            {value}
          </Link>
          {row.description && (
            <p className="text-sm text-gray-500 mt-1">{row.description}</p>
          )}
        </div>
      )
    },
    {
      key: 'slug' as keyof ContentType,
      label: 'Slug',
      render: (value: string) => (
        <code className="px-2 py-1 text-xs bg-gray-100 rounded">{value}</code>
      )
    },
    {
      key: 'fields' as keyof ContentType,
      label: 'Fields',
      render: (value: any[]) => (
        <span className="text-sm text-gray-600">
          {value?.length || 0} field{value?.length !== 1 ? 's' : ''}
        </span>
      )
    },
    {
      key: 'created_at' as keyof ContentType,
      label: 'Created',
      sortable: true,
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleDateString()}
        </span>
      )
    },
    {
      key: 'id' as keyof ContentType,
      label: 'Actions',
      render: (_: string, row: ContentType) => (
        <div className="flex items-center space-x-2">
          <Link to={`/content-types/${row.id}`}>
            <Button variant="ghost" size="sm">
              <Edit className="w-4 h-4" />
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (confirm(`Are you sure you want to delete "${row.name}"?`)) {
                deleteContentType(row.id);
              }
            }}
          >
            <Trash2 className="w-4 h-4 text-red-600" />
          </Button>
        </div>
      )
    }
  ];

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Content Types</h1>
            <p className="mt-1 text-sm text-gray-600">
              Define the structure of your content with custom fields and validation.
            </p>
          </div>
          <Link to="/content-types/new">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Create Content Type
            </Button>
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <DataTable
          columns={columns}
          data={contentTypes}
          getRowId={(row) => row.id}
          emptyMessage="No content types created yet. Create your first content type to get started."
        />
      </div>
    </div>
  );
};

export default ContentTypeList;