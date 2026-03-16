import React, { useState } from 'react';
import { Grid, List, Upload, Search, Trash2, Download, Eye } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { useAssets } from '@/hooks/useAssets';

interface Asset {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  created_at: string;
  metadata?: Record<string, any>;
}

const AssetManager: React.FC = () => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

  const { assets, loading, uploadAssets, deleteAsset } = useAssets();

  const filteredAssets = assets.filter(asset =>
    asset.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const isImage = (type: string) => type.startsWith('image/');
  const isVideo = (type: string) => type.startsWith('video/');

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const fileArray = Array.from(files);

    // Initialize progress tracking
    const initialProgress: Record<string, number> = {};
    fileArray.forEach((file, index) => {
      initialProgress[`${file.name}_${index}`] = 0;
    });
    setUploadProgress(initialProgress);

    try {
      await uploadAssets(fileArray, (fileName: string, progress: number) => {
        setUploadProgress(prev => ({
          ...prev,
          [fileName]: progress
        }));
      });
    } finally {
      setUploadProgress({});
    }

    // Reset input
    event.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const event = {
        target: { files: files }
      } as any;
      handleFileUpload(event);
    }
  };

  const GridView = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {filteredAssets.map((asset) => (
        <div
          key={asset.id}
          className="group bg-white rounded-lg border border-gray-200 p-3 hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => setSelectedAsset(asset)}
        >
          <div className="aspect-square bg-gray-100 rounded-md mb-3 flex items-center justify-center overflow-hidden">
            {isImage(asset.type) ? (
              <img
                src={asset.url}
                alt={asset.name}
                className="w-full h-full object-cover"
              />
            ) : isVideo(asset.type) ? (
              <video
                src={asset.url}
                className="w-full h-full object-cover"
                muted
              />
            ) : (
              <div className="text-gray-400 text-center">
                <div className="w-8 h-8 mx-auto mb-1">
                  📄
                </div>
                <span className="text-xs">
                  {asset.type.split('/')[1]?.toUpperCase()}
                </span>
              </div>
            )}
          </div>
          <p className="text-sm font-medium text-gray-900 truncate mb-1">
            {asset.name}
          </p>
          <p className="text-xs text-gray-500">
            {formatFileSize(asset.size)}
          </p>
        </div>
      ))}
    </div>
  );

  const ListView = () => (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Name
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Type
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Size
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Uploaded
            </th>
            <th className="relative px-6 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {filteredAssets.map((asset) => (
            <tr key={asset.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="flex items-center">
                  <div className="flex-shrink-0 h-10 w-10">
                    {isImage(asset.type) ? (
                      <img
                        className="h-10 w-10 rounded object-cover"
                        src={asset.url}
                        alt={asset.name}
                      />
                    ) : (
                      <div className="h-10 w-10 bg-gray-200 rounded flex items-center justify-center">
                        📄
                      </div>
                    )}
                  </div>
                  <div className="ml-4">
                    <div className="text-sm font-medium text-gray-900">
                      {asset.name}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {asset.type}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {formatFileSize(asset.size)}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {new Date(asset.created_at).toLocaleDateString()}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedAsset(asset)}
                >
                  <Eye className="w-4 h-4" />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Assets</h1>
            <p className="mt-1 text-sm text-gray-600">
              Upload and manage your media files and documents.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1 bg-gray-100 rounded-md p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1 rounded ${viewMode === 'grid' ? 'bg-white shadow-sm' : ''}`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1 rounded ${viewMode === 'list' ? 'bg-white shadow-sm' : ''}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <div>
              <input
                type="file"
                multiple
                accept="image/*,video/*,.pdf,.doc,.docx"
                onChange={handleFileUpload}
                className="hidden"
                id="asset-upload"
              />
              <label htmlFor="asset-upload">
                <Button as="span">
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Assets
                </Button>
              </label>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <Input
            placeholder="Search assets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            icon={<Search className="w-4 h-4" />}
            className="max-w-md"
          />
        </div>
      </div>

      {/* Upload progress */}
      {Object.keys(uploadProgress).length > 0 && (
        <div className="mb-6 space-y-2">
          {Object.entries(uploadProgress).map(([fileName, progress]) => (
            <div key={fileName} className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-900">{fileName.split('_')[0]}</span>
                <span className="text-sm text-gray-500">{Math.round(progress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drag and drop area */}
      <div
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="mb-6 border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-gray-400 transition-colors"
      >
        <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <p className="text-lg font-medium text-gray-600 mb-2">
          Drop files here to upload
        </p>
        <p className="text-sm text-gray-500">
          or click the upload button above
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          {searchQuery ? 'No assets found matching your search' : 'No assets uploaded yet'}
        </div>
      ) : viewMode === 'grid' ? (
        <GridView />
      ) : (
        <ListView />
      )}

      {/* Asset detail modal */}
      {selectedAsset && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedAsset(null)}
          title={selectedAsset.name}
          size="lg"
        >
          <div className="space-y-6">
            {/* Preview */}
            <div className="text-center">
              {isImage(selectedAsset.type) ? (
                <img
                  src={selectedAsset.url}
                  alt={selectedAsset.name}
                  className="max-w-full max-h-96 mx-auto rounded"
                />
              ) : isVideo(selectedAsset.type) ? (
                <video
                  src={selectedAsset.url}
                  controls
                  className="max-w-full max-h-96 mx-auto rounded"
                />
              ) : (
                <div className="bg-gray-100 rounded-lg p-12">
                  <div className="text-6xl mb-4">📄</div>
                  <p className="text-lg font-medium text-gray-600">
                    {selectedAsset.name}
                  </p>
                </div>
              )}
            </div>

            {/* Metadata */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700">Type:</span>
                <span className="ml-2 text-gray-600">{selectedAsset.type}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Size:</span>
                <span className="ml-2 text-gray-600">{formatFileSize(selectedAsset.size)}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Uploaded:</span>
                <span className="ml-2 text-gray-600">
                  {new Date(selectedAsset.created_at).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="font-medium text-gray-700">URL:</span>
                <span className="ml-2 text-gray-600 break-all">{selectedAsset.url}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-between pt-4">
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm('Are you sure you want to delete this asset?')) {
                    deleteAsset(selectedAsset.id);
                    setSelectedAsset(null);
                  }
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>

              <div className="flex space-x-3">
                <Button
                  variant="secondary"
                  as="a"
                  href={selectedAsset.url}
                  download={selectedAsset.name}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(selectedAsset.url);
                  }}
                >
                  Copy URL
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AssetManager;