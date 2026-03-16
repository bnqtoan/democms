import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, GripVertical, Trash2, Save } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useContentTypes } from '@/hooks/useContentTypes';

interface ContentTypeField {
  id: string;
  key: string;
  label: string;
  type: 'text' | 'richtext' | 'number' | 'boolean' | 'date' | 'media' | 'reference' | 'json' | 'select' | 'multi-select';
  required: boolean;
  config: {
    options?: string[];
    reference_type?: string;
    multiple?: boolean;
  };
}

interface ContentTypeData {
  name: string;
  slug: string;
  description: string;
  fields: ContentTypeField[];
}

const fieldTypes = [
  { value: 'text', label: 'Text' },
  { value: 'richtext', label: 'Rich Text' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'date', label: 'Date' },
  { value: 'media', label: 'Media' },
  { value: 'reference', label: 'Reference' },
  { value: 'json', label: 'JSON' },
  { value: 'select', label: 'Select' },
  { value: 'multi-select', label: 'Multi-Select' }
];

interface SortableFieldProps {
  field: ContentTypeField;
  contentTypes: any[];
  onUpdate: (id: string, updates: Partial<ContentTypeField>) => void;
  onDelete: (id: string) => void;
}

const SortableField: React.FC<SortableFieldProps> = ({
  field,
  contentTypes,
  onUpdate,
  onDelete
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const generateKey = (label: string) => {
    return label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white border border-gray-200 rounded-lg p-4 space-y-4"
    >
      <div className="flex items-center space-x-3">
        <button
          {...attributes}
          {...listeners}
          className="text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-5 h-5" />
        </button>

        <div className="flex-1 grid grid-cols-3 gap-4">
          <Input
            label="Label"
            value={field.label}
            onChange={(e) => {
              const label = e.target.value;
              onUpdate(field.id, {
                label,
                key: generateKey(label)
              });
            }}
            placeholder="Field label"
          />

          <Input
            label="Key"
            value={field.key}
            onChange={(e) => onUpdate(field.id, { key: e.target.value })}
            placeholder="field_key"
            pattern="^[a-z0-9_]+$"
          />

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Type</label>
            <select
              value={field.type}
              onChange={(e) => onUpdate(field.id, { type: e.target.value as any })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              {fieldTypes.map(type => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={field.required}
              onChange={(e) => onUpdate(field.id, { required: e.target.checked })}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Required</span>
          </label>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(field.id)}
          >
            <Trash2 className="w-4 h-4 text-red-600" />
          </Button>
        </div>
      </div>

      {/* Field-specific configuration */}
      {(field.type === 'select' || field.type === 'multi-select') && (
        <div className="pl-8">
          <Input
            label="Options (comma-separated)"
            value={field.config.options?.join(', ') || ''}
            onChange={(e) => {
              const options = e.target.value
                .split(',')
                .map(opt => opt.trim())
                .filter(opt => opt);
              onUpdate(field.id, {
                config: { ...field.config, options }
              });
            }}
            placeholder="Option 1, Option 2, Option 3"
          />
        </div>
      )}

      {field.type === 'reference' && (
        <div className="pl-8">
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Reference Type</label>
            <select
              value={field.config.reference_type || ''}
              onChange={(e) => onUpdate(field.id, {
                config: { ...field.config, reference_type: e.target.value }
              })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Select content type</option>
              {contentTypes.map(ct => (
                <option key={ct.slug} value={ct.slug}>
                  {ct.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

const ContentTypeBuilder: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { contentTypes, createContentType, updateContentType, getContentType } = useContentTypes();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ContentTypeData>({
    name: '',
    slug: '',
    description: '',
    fields: []
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    if (id && id !== 'new') {
      const contentType = getContentType(id);
      if (contentType) {
        setData({
          name: contentType.name,
          slug: contentType.slug,
          description: contentType.description || '',
          fields: contentType.fields || []
        });
      }
    }
  }, [id, getContentType]);

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const addField = () => {
    const newField: ContentTypeField = {
      id: `field_${Date.now()}`,
      key: '',
      label: '',
      type: 'text',
      required: false,
      config: {}
    };
    setData(prev => ({
      ...prev,
      fields: [...prev.fields, newField]
    }));
  };

  const updateField = (fieldId: string, updates: Partial<ContentTypeField>) => {
    setData(prev => ({
      ...prev,
      fields: prev.fields.map(field =>
        field.id === fieldId ? { ...field, ...updates } : field
      )
    }));
  };

  const deleteField = (fieldId: string) => {
    setData(prev => ({
      ...prev,
      fields: prev.fields.filter(field => field.id !== fieldId)
    }));
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      setData(prev => {
        const oldIndex = prev.fields.findIndex(field => field.id === active.id);
        const newIndex = prev.fields.findIndex(field => field.id === over.id);

        return {
          ...prev,
          fields: arrayMove(prev.fields, oldIndex, newIndex)
        };
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        ...data,
        fields: data.fields.map(({ id, ...field }) => field)
      };

      if (id && id !== 'new') {
        await updateContentType(id, payload);
      } else {
        await createContentType(payload);
      }

      navigate('/content-types');
    } catch (error) {
      console.error('Failed to save content type:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          {id && id !== 'new' ? 'Edit Content Type' : 'Create Content Type'}
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Define the structure and fields for your content.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h2>
          <div className="grid grid-cols-2 gap-6">
            <Input
              label="Name"
              value={data.name}
              onChange={(e) => {
                const name = e.target.value;
                setData(prev => ({
                  ...prev,
                  name,
                  slug: generateSlug(name)
                }));
              }}
              required
              placeholder="Blog Post"
            />

            <Input
              label="Slug"
              value={data.slug}
              onChange={(e) => setData(prev => ({ ...prev, slug: e.target.value }))}
              required
              placeholder="blog-post"
              pattern="^[a-z0-9-]+$"
            />
          </div>

          <div className="mt-6">
            <Input
              label="Description"
              value={data.description}
              onChange={(e) => setData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Optional description for this content type"
            />
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-medium text-gray-900">Fields</h2>
            <Button type="button" onClick={addField} variant="secondary">
              <Plus className="w-4 h-4 mr-2" />
              Add Field
            </Button>
          </div>

          {data.fields.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <p>No fields added yet. Click "Add Field" to get started.</p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={data.fields.map(f => f.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-4">
                  {data.fields.map((field) => (
                    <SortableField
                      key={field.id}
                      field={field}
                      contentTypes={contentTypes}
                      onUpdate={updateField}
                      onDelete={deleteField}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        <div className="flex justify-end space-x-4">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/content-types')}
          >
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            <Save className="w-4 h-4 mr-2" />
            Save Content Type
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ContentTypeBuilder;