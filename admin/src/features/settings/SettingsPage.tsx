import React, { useState, useEffect } from 'react';
import { Save, Lock, AlertTriangle, CheckCircle } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { useWorkspace } from '@/hooks/useWorkspace';
import { supabase } from '@/lib/supabase';

interface WorkspaceSettings {
  name: string;
  slug: string;
  description?: string;
  plan: 'free' | 'pro' | 'enterprise';
  settings: {
    timezone?: string;
    date_format?: string;
    allow_public_signup?: boolean;
    content_approval_required?: boolean;
    webhook_retry_attempts?: number;
    auto_save_interval?: number;
  };
}

const planFeatures = {
  free: {
    name: 'Free',
    price: '$0/month',
    features: ['Up to 100 entries', 'Basic content types', 'API access'],
    limits: { entries: 100, content_types: 5, api_calls: 1000 }
  },
  pro: {
    name: 'Pro',
    price: '$29/month',
    features: ['Unlimited entries', 'Advanced fields', 'Webhooks', 'Collaboration'],
    limits: { entries: -1, content_types: -1, api_calls: 50000 }
  },
  enterprise: {
    name: 'Enterprise',
    price: 'Custom',
    features: ['Everything in Pro', 'SSO', 'Advanced security', 'Priority support'],
    limits: { entries: -1, content_types: -1, api_calls: -1 }
  }
};

const SettingsPage: React.FC = () => {
  const { active: workspace, refresh } = useWorkspace();
  const [settings, setSettings] = useState<WorkspaceSettings>({
    name: '',
    slug: '',
    description: '',
    plan: 'free',
    settings: {
      timezone: 'UTC',
      date_format: 'YYYY-MM-DD',
      allow_public_signup: false,
      content_approval_required: true,
      webhook_retry_attempts: 3,
      auto_save_interval: 30
    }
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    if (workspace) {
      setSettings({
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description || '',
        plan: workspace.plan || 'free',
        settings: {
          timezone: 'UTC',
          date_format: 'YYYY-MM-DD',
          allow_public_signup: false,
          content_approval_required: true,
          webhook_retry_attempts: 3,
          auto_save_interval: 30,
          ...workspace.settings
        }
      });
    }
    setLoading(false);
  }, [workspace]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const { error } = await supabase
        .from('workspaces')
        .update({
          name: settings.name,
          description: settings.description,
          settings: settings.settings
        })
        .eq('id', workspace?.id);

      if (error) throw error;

      await refresh();
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (deleteConfirmation !== workspace?.name) {
      alert('Please type the workspace name exactly to confirm deletion.');
      return;
    }

    try {
      const { error } = await supabase
        .from('workspaces')
        .delete()
        .eq('id', workspace?.id);

      if (error) throw error;

      // Redirect handled by useWorkspace hook
    } catch (error) {
      console.error('Failed to delete workspace:', error);
    }
  };

  const timezones = [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'Asia/Tokyo',
    'Asia/Shanghai',
    'Australia/Sydney'
  ];

  const dateFormats = [
    { value: 'YYYY-MM-DD', label: '2024-03-15' },
    { value: 'MM/DD/YYYY', label: '03/15/2024' },
    { value: 'DD/MM/YYYY', label: '15/03/2024' },
    { value: 'DD MMM YYYY', label: '15 Mar 2024' },
    { value: 'MMM DD, YYYY', label: 'Mar 15, 2024' }
  ];

  if (!workspace) {
    return <div className="p-6">No workspace selected</div>;
  }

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
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Workspace Settings</h1>
        <p className="mt-1 text-sm text-gray-600">
          Manage your workspace configuration and preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        {/* Basic Information */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input
              label="Workspace Name"
              value={settings.name}
              onChange={(e) => setSettings(prev => ({ ...prev, name: e.target.value }))}
              required
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Slug
              </label>
              <div className="flex items-center space-x-2">
                <Lock className="w-4 h-4 text-gray-400" />
                <span className="text-sm text-gray-500 font-mono">{settings.slug}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Workspace slug cannot be changed
              </p>
            </div>
          </div>

          <div className="mt-6">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={settings.description}
              onChange={(e) => setSettings(prev => ({ ...prev, description: e.target.value }))}
              rows={3}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Optional description for this workspace"
            />
          </div>
        </div>

        {/* Plan Information */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Current Plan</h2>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {planFeatures[settings.plan].name}
              </h3>
              <p className="text-gray-600">{planFeatures[settings.plan].price}</p>
              <ul className="mt-2 space-y-1">
                {planFeatures[settings.plan].features.map((feature, index) => (
                  <li key={index} className="flex items-center text-sm text-gray-600">
                    <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
            <Button variant="secondary" size="sm">
              Upgrade Plan
            </Button>
          </div>
        </div>

        {/* General Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">General Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timezone
              </label>
              <select
                value={settings.settings.timezone}
                onChange={(e) => setSettings(prev => ({
                  ...prev,
                  settings: { ...prev.settings, timezone: e.target.value }
                }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                {timezones.map(tz => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date Format
              </label>
              <select
                value={settings.settings.date_format}
                onChange={(e) => setSettings(prev => ({
                  ...prev,
                  settings: { ...prev.settings, date_format: e.target.value }
                }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                {dateFormats.map(format => (
                  <option key={format.value} value={format.value}>
                    {format.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Auto-save Interval (seconds)
              </label>
              <input
                type="number"
                min="10"
                max="300"
                value={settings.settings.auto_save_interval}
                onChange={(e) => setSettings(prev => ({
                  ...prev,
                  settings: { ...prev.settings, auto_save_interval: parseInt(e.target.value) }
                }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Webhook Retry Attempts
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={settings.settings.webhook_retry_attempts}
                onChange={(e) => setSettings(prev => ({
                  ...prev,
                  settings: { ...prev.settings, webhook_retry_attempts: parseInt(e.target.value) }
                }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.settings.content_approval_required}
                onChange={(e) => setSettings(prev => ({
                  ...prev,
                  settings: { ...prev.settings, content_approval_required: e.target.checked }
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">
                Require approval before publishing content
              </span>
            </label>

            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.settings.allow_public_signup}
                onChange={(e) => setSettings(prev => ({
                  ...prev,
                  settings: { ...prev.settings, allow_public_signup: e.target.checked }
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">
                Allow public signup to workspace
              </span>
            </label>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            <Save className="w-4 h-4 mr-2" />
            Save Settings
          </Button>
        </div>
      </form>

      {/* Danger Zone */}
      <div className="mt-12 bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center mb-4">
          <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
          <h2 className="text-lg font-medium text-red-900">Danger Zone</h2>
        </div>
        <p className="text-sm text-red-700 mb-4">
          These actions are permanent and cannot be undone.
        </p>

        <Button
          variant="danger"
          onClick={() => setShowDeleteModal(true)}
        >
          Delete Workspace
        </Button>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Workspace"
      >
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <AlertTriangle className="h-5 w-5 text-red-400 mr-2" />
              <div>
                <h3 className="text-sm font-medium text-red-800">
                  This action cannot be undone
                </h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>
                    This will permanently delete the workspace, all content,
                    and remove all team members. This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Input
            label={`Type "${workspace?.name}" to confirm`}
            value={deleteConfirmation}
            onChange={(e) => setDeleteConfirmation(e.target.value)}
            placeholder={workspace?.name}
          />

          <div className="flex justify-end space-x-3">
            <Button
              variant="secondary"
              onClick={() => {
                setShowDeleteModal(false);
                setDeleteConfirmation('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteWorkspace}
              disabled={deleteConfirmation !== workspace?.name}
            >
              Delete Workspace
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SettingsPage;
