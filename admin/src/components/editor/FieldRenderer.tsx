import React, { useState } from 'react';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import RichTextEditor from './RichTextEditor';
import AssetPicker from '../ui/AssetPicker';
import { supabase } from '@/lib/supabase';

interface ContentTypeField {
  key: string;
  label: string;
  type: 'text' | 'richtext' | 'number' | 'boolean' | 'date' | 'media' | 'reference' | 'json' | 'select' | 'multi-select';
  required?: boolean;
  config?: {
    options?: string[];
    reference_type?: string;
    multiple?: boolean;
  };
}

interface FieldRendererProps {
  field: ContentTypeField;
  value: any;
  onChange: (value: any) => void;
  error?: string;
}

const FieldRenderer: React.FC<FieldRendererProps> = ({
  field,
  value,
  onChange,
  error
}) => {
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [referenceOptions, setReferenceOptions] = useState<Array<{id: string, title: string}>>([]);
  const [referenceLoading, setReferenceLoading] = useState(false);

  const loadReferenceOptions = async () => {
    if (!field.config?.reference_type || referenceLoading) return;

    setReferenceLoading(true);
    try {
      const { data } = await supabase
        .from('entries')
        .select('id, title')
        .eq('content_type', field.config.reference_type)
        .eq('status', 'published')
        .limit(50);

      setReferenceOptions(data || []);
    } catch (error) {
      console.error('Failed to load reference options:', error);
    } finally {
      setReferenceLoading(false);
    }
  };

  React.useEffect(() => {
    if (field.type === 'reference') {
      loadReferenceOptions();
    }
  }, [field.type, field.config?.reference_type]);

  const renderField = () => {
    switch (field.type) {
      case 'text':
        return (
          <Input
            label={field.label}
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            error={error}
            required={field.required}
          />
        );

      case 'richtext':
        return (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <RichTextEditor
              content={value}
              onChange={onChange}
              placeholder={`Enter ${field.label.toLowerCase()}...`}
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'number':
        return (
          <Input
            type="number"
            label={field.label}
            value={value || ''}
            onChange={(e) => onChange(Number(e.target.value))}
            error={error}
            required={field.required}
          />
        );

      case 'boolean':
        return (
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id={field.key}
              checked={value || false}
              onChange={(e) => onChange(e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor={field.key} className="text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            {error && <p className="text-sm text-red-600 mt-1">{error}</p>}
          </div>
        );

      case 'date':
        return (
          <Input
            type="date"
            label={field.label}
            value={value ? new Date(value).toISOString().split('T')[0] : ''}
            onChange={(e) => onChange(e.target.value)}
            error={error}
            required={field.required}
          />
        );

      case 'media':
        return (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <div className="flex items-center space-x-3">
              {value && (
                <div className="flex items-center space-x-2">
                  <img
                    src={value.url}
                    alt={value.name}
                    className="w-16 h-16 object-cover rounded"
                  />
                  <span className="text-sm text-gray-600">{value.name}</span>
                </div>
              )}
              <Button
                onClick={() => setShowAssetPicker(true)}
                variant="secondary"
                size="sm"
              >
                {value ? 'Change' : 'Select'} Media
              </Button>
              {value && (
                <Button
                  onClick={() => onChange(null)}
                  variant="ghost"
                  size="sm"
                >
                  Remove
                </Button>
              )}
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}

            <Modal
              isOpen={showAssetPicker}
              onClose={() => setShowAssetPicker(false)}
              title="Select Media"
              size="lg"
            >
              <AssetPicker
                onSelect={(asset) => {
                  onChange(asset);
                  setShowAssetPicker(false);
                }}
              />
            </Modal>
          </div>
        );

      case 'reference':
        return (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <select
              value={value || ''}
              onChange={(e) => onChange(e.target.value)}
              disabled={referenceLoading}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Select {field.label}</option>
              {referenceOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.title}
                </option>
              ))}
            </select>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'json':
        return (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <textarea
              value={typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
              onChange={(e) => {
                try {
                  onChange(JSON.parse(e.target.value));
                } catch {
                  onChange(e.target.value);
                }
              }}
              rows={6}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              placeholder="Enter valid JSON..."
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'select':
        return (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <select
              value={value || ''}
              onChange={(e) => onChange(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Select {field.label}</option>
              {field.config?.options?.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'multi-select':
        const selectedValues = value || [];
        return (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-300 rounded-md p-3">
              {field.config?.options?.map((option) => (
                <label key={option} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={selectedValues.includes(option)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        onChange([...selectedValues, option]);
                      } else {
                        onChange(selectedValues.filter((v: string) => v !== option));
                      }
                    }}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">{option}</span>
                </label>
              ))}
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        );

      default:
        return (
          <div className="text-red-500 text-sm">
            Unsupported field type: {field.type}
          </div>
        );
    }
  };

  return <div className="mb-6">{renderField()}</div>;
};

export default FieldRenderer;