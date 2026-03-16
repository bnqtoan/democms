import React, { useState } from 'react';
import { Search, Upload, Image as ImageIcon, File } from 'lucide-react';
import Button from './Button';
import Input from './Input';
import { useAssets } from '@/hooks/useAssets';

interface Asset {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  created_at: string;
}

interface AssetPickerProps {
  onSelect: (asset: Asset) => void;
}

const AssetPicker: React.FC<AssetPickerProps> = ({ onSelect }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const { assets, loading, uploadAssets } = useAssets();

  const filteredAssets = assets.filter(asset =>
    asset.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      await uploadAssets(Array.from(files));
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const isImage = (type: string) => type.startsWith('image/');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Input
          placeholder="Search assets..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          icon={<Search className="w-4 h-4" />}
          className="flex-1 mr-4"
        />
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
            <Button as="span" variant="secondary" size="sm">
              <Upload className="w-4 h-4 mr-2" />
              Upload
            </Button>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-96 overflow-y-auto">
          {filteredAssets.map((asset) => (
            <div
              key={asset.id}
              onClick={() => onSelect(asset)}
              className="group cursor-pointer bg-gray-50 rounded-lg p-3 hover:bg-gray-100 transition-colors"
            >
              <div className="aspect-square bg-white rounded-md mb-2 flex items-center justify-center overflow-hidden">
                {isImage(asset.type) ? (
                  <img
                    src={asset.url}
                    alt={asset.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-gray-400">
                    {asset.type.includes('pdf') ? (
                      <File className="w-8 h-8" />
                    ) : asset.type.includes('video') ? (
                      <ImageIcon className="w-8 h-8" />
                    ) : (
                      <File className="w-8 h-8" />
                    )}
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {asset.name}
                </p>
                <p className="text-xs text-gray-500">
                  {formatFileSize(asset.size)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filteredAssets.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          {searchQuery ? 'No assets found matching your search' : 'No assets uploaded yet'}
        </div>
      )}
    </div>
  );
};

export default AssetPicker;