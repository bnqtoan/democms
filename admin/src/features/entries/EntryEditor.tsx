import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, Clock, Users, History, Calendar } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import StatusBadge from '@/components/ui/StatusBadge';
import FieldRenderer from '@/components/editor/FieldRenderer';
import { useEntry } from '@/hooks/useEntry';
import { useRealtimeEntry } from '@/hooks/useRealtimeEntry';
import { useVersions } from '@/hooks/useVersions';
import { useContentTypes } from '@/hooks/useContentTypes';

interface Entry {
  id: string;
  title: string;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  content_type: string;
  data: Record<string, any>;
  scheduled_at?: string;
}

const statusTransitions = {
  draft: ['in_review', 'published'],
  in_review: ['draft', 'published'],
  published: ['archived'],
  archived: ['draft']
};

const EntryEditor: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [showVersions, setShowVersions] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  const { entry, loading, updateEntry, updateStatus } = useEntry(id);
  const { presenceUsers } = useRealtimeEntry(id);
  const { versions, loadVersions } = useVersions(id);
  const { contentTypes, getContentType } = useContentTypes();

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const contentType = entry ? getContentType(entry.content_type) : null;

  useEffect(() => {
    if (entry) {
      setFormData({ title: entry.title, ...entry.data });
    }
  }, [entry]);

  useEffect(() => {
    if (id && id !== 'new') {
      loadVersions();
    }
  }, [id, loadVersions]);

  // Auto-save on blur
  useEffect(() => {
    const handleBlur = async () => {
      if (entry && JSON.stringify(formData) !== JSON.stringify({ title: entry.title, ...entry.data })) {
        await handleSave();
      }
    };

    const inputs = document.querySelectorAll('input, textarea, select');
    inputs.forEach(input => input.addEventListener('blur', handleBlur));

    return () => {
      inputs.forEach(input => input.removeEventListener('blur', handleBlur));
    };
  }, [entry, formData]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title?.trim()) {
      newErrors.title = 'Title is required';
    }

    if (contentType) {
      contentType.fields.forEach(field => {
        if (field.required && !formData[field.key]) {
          newErrors[field.key] = `${field.label} is required`;
        }
      });
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      const { title, ...data } = formData;
      await updateEntry({ title, data });
      setLastSaved(new Date());
    } catch (error) {
      console.error('Failed to save entry:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    await updateStatus(newStatus);
  };

  const handleSchedulePublish = async () => {
    if (!scheduledDate || !scheduledTime) return;

    const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`);
    await updateEntry({ scheduled_at: scheduledAt.toISOString() });
    setShowScheduleModal(false);
  };

  const getAvailableTransitions = () => {
    if (!entry) return [];
    return statusTransitions[entry.status] || [];
  };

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

  if (!entry && id !== 'new') {
    return (
      <div className="p-6">
        <div className="text-center">
          <p className="text-gray-500">Entry not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Main editor */}
      <div className="flex-1 overflow-auto">
        <div className="p-6 max-w-4xl mx-auto">
          {/* Status bar */}
          {entry && (
            <div className="mb-6 bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <StatusBadge status={entry.status} />

                  {presenceUsers.length > 0 && (
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-gray-400" />
                      <div className="flex -space-x-2">
                        {presenceUsers.slice(0, 3).map((user, index) => (
                          <div
                            key={user.id}
                            className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-xs text-white border-2 border-white"
                            title={user.email}
                          >
                            {user.email[0].toUpperCase()}
                          </div>
                        ))}
                        {presenceUsers.length > 3 && (
                          <div className="w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-xs text-white border-2 border-white">
                            +{presenceUsers.length - 3}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {lastSaved && (
                    <div className="flex items-center text-sm text-gray-500">
                      <Clock className="w-4 h-4 mr-1" />
                      Saved {lastSaved.toLocaleTimeString()}
                    </div>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  {getAvailableTransitions().map(status => (
                    <Button
                      key={status}
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (status === 'published') {
                          setShowScheduleModal(true);
                        } else {
                          handleStatusChange(status);
                        }
                      }}
                    >
                      {status === 'in_review' ? 'Submit for Review' :
                       status === 'published' ? 'Publish' :
                       status === 'archived' ? 'Archive' : 'Move to Draft'}
                    </Button>
                  ))}

                  <Button
                    onClick={handleSave}
                    loading={saving}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Form */}
          <div className="space-y-8">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <FieldRenderer
                field={{
                  key: 'title',
                  label: 'Title',
                  type: 'text',
                  required: true
                }}
                value={formData.title || ''}
                onChange={(value) => setFormData(prev => ({ ...prev, title: value }))}
                error={errors.title}
              />
            </div>

            {contentType?.fields.map(field => (
              <div key={field.key} className="bg-white rounded-lg border border-gray-200 p-6">
                <FieldRenderer
                  field={field}
                  value={formData[field.key]}
                  onChange={(value) => setFormData(prev => ({ ...prev, [field.key]: value }))}
                  error={errors[field.key]}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Version history sidebar */}
      {showVersions && versions.length > 0 && (
        <div className="w-80 border-l border-gray-200 bg-white">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-gray-900">Version History</h3>
              <button
                onClick={() => setShowVersions(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3 overflow-auto">
            {versions.map((version, index) => (
              <div
                key={version.id}
                className="p-3 border border-gray-200 rounded-md hover:bg-gray-50 cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">
                    Version {versions.length - index}
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(version.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-gray-600">
                  {version.title || 'Untitled'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Floating version button */}
      {entry && (
        <button
          onClick={() => setShowVersions(!showVersions)}
          className="fixed bottom-6 right-6 bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-colors"
        >
          <History className="w-5 h-5" />
        </button>
      )}

      {/* Schedule publish modal */}
      <Modal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Publication"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Choose when this entry should be published.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Time
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-between pt-4">
            <Button
              variant="secondary"
              onClick={() => handleStatusChange('published')}
            >
              Publish Now
            </Button>

            <div className="flex space-x-3">
              <Button
                variant="secondary"
                onClick={() => setShowScheduleModal(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSchedulePublish}
                disabled={!scheduledDate || !scheduledTime}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Schedule
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default EntryEditor;