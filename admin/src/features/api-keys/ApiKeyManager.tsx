import React, { useState, useEffect } from 'react';
import { Plus, Eye, EyeOff, Copy, Check, Trash2, Key } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import DataTable from '@/components/ui/DataTable';
import { supabase } from '@/lib/supabase';

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  expires_at?: string;
  created_at: string;
  last_used_at?: string;
}

const availableScopes = [
  { key: 'read', label: 'Read', description: 'View content and assets' },
  { key: 'write', label: 'Write', description: 'Create and update content' },
  { key: 'delete', label: 'Delete', description: 'Delete content and assets' }
];

const ApiKeyManager: React.FC = () => {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [generatedKey, setGeneratedKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    scopes: [] as string[],
    expires_at: ''
  });

  useEffect(() => {
    loadApiKeys();
  }, []);

  const loadApiKeys = async () => {
    try {
      const { data, error } = await supabase
        .from('api_keys')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setApiKeys(data || []);
    } catch (error) {
      console.error('Failed to load API keys:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateApiKey = () => {
    // Generate a 32-character random key
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'sk_';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const hashKey = async (key: string) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(key);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Generate the API key client-side
      const apiKey = generateApiKey();
      const keyHash = await hashKey(apiKey);
      const keyPrefix = apiKey.substring(0, 10) + '...';

      const { error } = await supabase
        .from('api_keys')
        .insert({
          name: formData.name,
          key_hash: keyHash,
          key_prefix: keyPrefix,
          scopes: formData.scopes,
          expires_at: formData.expires_at || null
        });

      if (error) throw error;

      // Show the generated key to the user
      setGeneratedKey(apiKey);
      setShowKey(true);

      await loadApiKeys();
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error('Failed to create API key:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      scopes: [],
      expires_at: ''
    });
  };

  const handleScopeChange = (scopeKey: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      scopes: checked
        ? [...prev.scopes, scopeKey]
        : prev.scopes.filter(s => s !== scopeKey)
    }));
  };

  const handleDelete = async (apiKey: ApiKey) => {
    if (!confirm(`Are you sure you want to revoke "${apiKey.name}"?`)) return;

    try {
      const { error } = await supabase
        .from('api_keys')
        .delete()
        .eq('id', apiKey.id);

      if (error) throw error;
      await loadApiKeys();
    } catch (error) {
      console.error('Failed to delete API key:', error);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const isExpired = (expiresAt?: string) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  const columns = [
    {
      key: 'name' as keyof ApiKey,
      label: 'Name',
      render: (value: string, row: ApiKey) => (
        <div>
          <div className="font-medium text-gray-900">{value}</div>
          <div className="text-sm text-gray-500 font-mono">{row.key_prefix}</div>
        </div>
      )
    },
    {
      key: 'scopes' as keyof ApiKey,
      label: 'Scopes',
      render: (value: string[]) => (
        <div className="flex flex-wrap gap-1">
          {value.map(scope => (
            <span
              key={scope}
              className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
            >
              {scope}
            </span>
          ))}
        </div>
      )
    },
    {
      key: 'expires_at' as keyof ApiKey,
      label: 'Expires',
      render: (value?: string, row?: ApiKey) => {
        if (!value) return <span className="text-sm text-gray-500">Never</span>;

        const expired = isExpired(value);
        return (
          <span className={`text-sm ${expired ? 'text-red-600' : 'text-gray-600'}`}>
            {new Date(value).toLocaleDateString()}
            {expired && ' (Expired)'}
          </span>
        );
      }
    },
    {
      key: 'last_used_at' as keyof ApiKey,
      label: 'Last Used',
      render: (value?: string) => (
        <span className="text-sm text-gray-600">
          {value ? new Date(value).toLocaleDateString() : 'Never'}
        </span>
      )
    },
    {
      key: 'created_at' as keyof ApiKey,
      label: 'Created',
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleDateString()}
        </span>
      )
    },
    {
      key: 'id' as keyof ApiKey,
      label: 'Actions',
      render: (_: string, row: ApiKey) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleDelete(row)}
        >
          <Trash2 className="w-4 h-4 text-red-600" />
        </Button>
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
            <h1 className="text-2xl font-bold text-gray-900">API Keys</h1>
            <p className="mt-1 text-sm text-gray-600">
              Manage API keys for programmatic access to your content.
            </p>
          </div>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create API Key
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <DataTable
          columns={columns}
          data={apiKeys}
          getRowId={(row) => row.id}
          emptyMessage="No API keys created yet. Create your first API key to get started."
        />
      </div>

      {/* API Key Form Modal */}
      <Modal
        isOpen={showForm}
        onClose={() => {
          setShowForm(false);
          resetForm();
        }}
        title="Create API Key"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Name"
            value={formData.name}
            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            required
            placeholder="Production API Key"
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Scopes
            </label>
            <div className="space-y-3">
              {availableScopes.map(scope => (
                <label key={scope.key} className="flex items-start">
                  <input
                    type="checkbox"
                    checked={formData.scopes.includes(scope.key)}
                    onChange={(e) => handleScopeChange(scope.key, e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mt-1"
                  />
                  <div className="ml-2">
                    <div className="text-sm font-medium text-gray-700">{scope.label}</div>
                    <div className="text-xs text-gray-500">{scope.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <Input
              label="Expiry Date (Optional)"
              type="date"
              value={formData.expires_at}
              onChange={(e) => setFormData(prev => ({ ...prev, expires_at: e.target.value }))}
              min={new Date().toISOString().split('T')[0]}
            />
            <p className="mt-1 text-xs text-gray-500">
              Leave empty for no expiration
            </p>
          </div>

          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={formData.scopes.length === 0}>
              Create API Key
            </Button>
          </div>
        </form>
      </Modal>

      {/* Generated API Key Modal */}
      <Modal
        isOpen={showKey}
        onClose={() => setShowKey(false)}
        title="API Key Created"
      >
        <div className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <Key className="h-5 w-5 text-yellow-400" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">
                  Important: Save this key
                </h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>
                    This is the only time you'll see this API key. Make sure to save it
                    somewhere secure.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              API Key
            </label>
            <div className="flex items-center space-x-2">
              <code className="flex-1 px-3 py-2 bg-gray-100 border border-gray-300 rounded-md font-mono text-sm">
                {generatedKey}
              </code>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyToClipboard(generatedKey)}
              >
                {copied ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="text-sm text-gray-600">
            <p><strong>Usage:</strong> Include this key in the Authorization header:</p>
            <code className="block mt-1 p-2 bg-gray-100 rounded text-xs">
              Authorization: Bearer {generatedKey}
            </code>
          </div>

          <div className="flex justify-end">
            <Button onClick={() => setShowKey(false)}>
              I've saved the key
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ApiKeyManager;