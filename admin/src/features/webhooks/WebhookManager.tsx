import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, ToggleLeft, ToggleRight, ExternalLink, Clock } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase';

interface Webhook {
  id: string;
  name: string;
  url: string;
  events: string[];
  active: boolean;
  secret?: string;
  created_at: string;
}

interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event: string;
  status: 'success' | 'failed' | 'pending';
  response_status?: number;
  attempts: number;
  created_at: string;
  delivered_at?: string;
}

const availableEvents = [
  { key: 'entry.created', label: 'Entry Created' },
  { key: 'entry.updated', label: 'Entry Updated' },
  { key: 'entry.published', label: 'Entry Published' },
  { key: 'entry.deleted', label: 'Entry Deleted' }
];

const WebhookManager: React.FC = () => {
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [selectedWebhook, setSelectedWebhook] = useState<Webhook | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showDeliveries, setShowDeliveries] = useState(false);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    url: '',
    events: [] as string[],
    secret: ''
  });

  useEffect(() => {
    loadWebhooks();
  }, []);

  const loadWebhooks = async () => {
    try {
      const { data, error } = await supabase
        .from('webhooks')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setWebhooks(data || []);
    } catch (error) {
      console.error('Failed to load webhooks:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDeliveries = async (webhookId: string) => {
    try {
      const { data, error } = await supabase
        .from('webhook_deliveries')
        .select('*')
        .eq('webhook_id', webhookId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setDeliveries(data || []);
    } catch (error) {
      console.error('Failed to load deliveries:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (selectedWebhook) {
        const { error } = await supabase
          .from('webhooks')
          .update({
            name: formData.name,
            url: formData.url,
            events: formData.events,
            secret: formData.secret || null
          })
          .eq('id', selectedWebhook.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('webhooks')
          .insert({
            name: formData.name,
            url: formData.url,
            events: formData.events,
            secret: formData.secret || null,
            active: true
          });

        if (error) throw error;
      }

      await loadWebhooks();
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error('Failed to save webhook:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      url: '',
      events: [],
      secret: ''
    });
    setSelectedWebhook(null);
  };

  const handleEdit = (webhook: Webhook) => {
    setSelectedWebhook(webhook);
    setFormData({
      name: webhook.name,
      url: webhook.url,
      events: webhook.events,
      secret: webhook.secret || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (webhook: Webhook) => {
    if (!confirm(`Are you sure you want to delete "${webhook.name}"?`)) return;

    try {
      const { error } = await supabase
        .from('webhooks')
        .delete()
        .eq('id', webhook.id);

      if (error) throw error;
      await loadWebhooks();
    } catch (error) {
      console.error('Failed to delete webhook:', error);
    }
  };

  const toggleActive = async (webhook: Webhook) => {
    try {
      const { error } = await supabase
        .from('webhooks')
        .update({ active: !webhook.active })
        .eq('id', webhook.id);

      if (error) throw error;
      await loadWebhooks();
    } catch (error) {
      console.error('Failed to toggle webhook:', error);
    }
  };

  const handleEventChange = (eventKey: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      events: checked
        ? [...prev.events, eventKey]
        : prev.events.filter(e => e !== eventKey)
    }));
  };

  const webhookColumns = [
    {
      key: 'name' as keyof Webhook,
      label: 'Name',
      render: (value: string, row: Webhook) => (
        <div>
          <div className="font-medium text-gray-900">{value}</div>
          <div className="text-sm text-gray-500">{row.url}</div>
        </div>
      )
    },
    {
      key: 'events' as keyof Webhook,
      label: 'Events',
      render: (value: string[]) => (
        <div className="flex flex-wrap gap-1">
          {value.map(event => (
            <span
              key={event}
              className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
            >
              {event}
            </span>
          ))}
        </div>
      )
    },
    {
      key: 'active' as keyof Webhook,
      label: 'Status',
      render: (value: boolean) => (
        <StatusBadge status={value ? 'published' : 'draft'} />
      )
    },
    {
      key: 'created_at' as keyof Webhook,
      label: 'Created',
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleDateString()}
        </span>
      )
    },
    {
      key: 'id' as keyof Webhook,
      label: 'Actions',
      render: (_: string, row: Webhook) => (
        <div className="flex items-center space-x-2">
          <button
            onClick={() => toggleActive(row)}
            className="text-gray-400 hover:text-gray-600"
          >
            {row.active ? (
              <ToggleRight className="w-5 h-5 text-green-600" />
            ) : (
              <ToggleLeft className="w-5 h-5" />
            )}
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedWebhook(row);
              loadDeliveries(row.id);
              setShowDeliveries(true);
            }}
          >
            <Clock className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleEdit(row)}
          >
            <Edit className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleDelete(row)}
          >
            <Trash2 className="w-4 h-4 text-red-600" />
          </Button>
        </div>
      )
    }
  ];

  const deliveryColumns = [
    {
      key: 'event' as keyof WebhookDelivery,
      label: 'Event',
      render: (value: string) => (
        <span className="font-mono text-sm">{value}</span>
      )
    },
    {
      key: 'status' as keyof WebhookDelivery,
      label: 'Status',
      render: (value: WebhookDelivery['status'], row: WebhookDelivery) => (
        <div className="flex items-center space-x-2">
          <StatusBadge
            status={value === 'success' ? 'published' : value === 'failed' ? 'archived' : 'draft'}
          />
          {row.response_status && (
            <span className="text-sm text-gray-500">({row.response_status})</span>
          )}
        </div>
      )
    },
    {
      key: 'attempts' as keyof WebhookDelivery,
      label: 'Attempts',
      render: (value: number) => (
        <span className="text-sm text-gray-600">{value}</span>
      )
    },
    {
      key: 'created_at' as keyof WebhookDelivery,
      label: 'Created',
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleString()}
        </span>
      )
    },
    {
      key: 'delivered_at' as keyof WebhookDelivery,
      label: 'Delivered',
      render: (value?: string) => (
        <span className="text-sm text-gray-600">
          {value ? new Date(value).toLocaleString() : 'Pending'}
        </span>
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
            <h1 className="text-2xl font-bold text-gray-900">Webhooks</h1>
            <p className="mt-1 text-sm text-gray-600">
              Configure webhooks to receive real-time notifications about content changes.
            </p>
          </div>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Webhook
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <DataTable
          columns={webhookColumns}
          data={webhooks}
          getRowId={(row) => row.id}
          emptyMessage="No webhooks configured yet. Create your first webhook to get started."
        />
      </div>

      {/* Webhook Form Modal */}
      <Modal
        isOpen={showForm}
        onClose={() => {
          setShowForm(false);
          resetForm();
        }}
        title={selectedWebhook ? 'Edit Webhook' : 'Create Webhook'}
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Name"
            value={formData.name}
            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            required
            placeholder="My Webhook"
          />

          <Input
            label="URL"
            type="url"
            value={formData.url}
            onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
            required
            placeholder="https://example.com/webhook"
            icon={<ExternalLink className="w-4 h-4" />}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Events
            </label>
            <div className="space-y-2">
              {availableEvents.map(event => (
                <label key={event.key} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.events.includes(event.key)}
                    onChange={(e) => handleEventChange(event.key, e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">{event.label}</span>
                </label>
              ))}
            </div>
          </div>

          <Input
            label="Secret (Optional)"
            type="password"
            value={formData.secret}
            onChange={(e) => setFormData(prev => ({ ...prev, secret: e.target.value }))}
            placeholder="Webhook secret for signature verification"
          />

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
            <Button type="submit">
              {selectedWebhook ? 'Update' : 'Create'} Webhook
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delivery Log Modal */}
      <Modal
        isOpen={showDeliveries}
        onClose={() => setShowDeliveries(false)}
        title={`Delivery Log - ${selectedWebhook?.name}`}
        size="xl"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Recent webhook deliveries for this endpoint.
          </p>

          <DataTable
            columns={deliveryColumns}
            data={deliveries}
            getRowId={(row) => row.id}
            emptyMessage="No deliveries yet."
          />
        </div>
      </Modal>
    </div>
  );
};

export default WebhookManager;