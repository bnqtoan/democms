import React, { useState, useEffect } from 'react';
import { Filter, Search, Download, Eye, Database, User, Calendar } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import DataTable from '@/components/ui/DataTable';
import Pagination from '@/components/ui/Pagination';
import StatusBadge from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase';

interface AuditLog {
  id: string;
  user: {
    email: string;
  };
  action: 'create' | 'update' | 'delete' | 'publish' | 'unpublish';
  table_name: string;
  record_id: string;
  record_title?: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

const actionColors = {
  create: 'green',
  update: 'blue',
  delete: 'red',
  publish: 'purple',
  unpublish: 'gray'
};

const tableLabels = {
  entries: 'Entry',
  content_types: 'Content Type',
  assets: 'Asset',
  webhooks: 'Webhook',
  api_keys: 'API Key',
  users_workspaces: 'Member'
};

const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    action: '',
    table_name: '',
    user_id: '',
    date_from: '',
    date_to: ''
  });

  useEffect(() => {
    loadLogs(true);
  }, [filters]);

  const loadLogs = async (reset = false) => {
    setLoading(true);
    try {
      let query = supabase
        .from('audit_logs')
        .select(`
          id,
          action,
          table_name,
          record_id,
          record_title,
          old_values,
          new_values,
          ip_address,
          user_agent,
          created_at,
          user:users (
            email
          )
        `)
        .order('created_at', { ascending: false })
        .limit(50);

      // Apply filters
      if (filters.action) {
        query = query.eq('action', filters.action);
      }
      if (filters.table_name) {
        query = query.eq('table_name', filters.table_name);
      }
      if (filters.user_id) {
        query = query.eq('user_id', filters.user_id);
      }
      if (filters.date_from) {
        query = query.gte('created_at', `${filters.date_from}T00:00:00`);
      }
      if (filters.date_to) {
        query = query.lte('created_at', `${filters.date_to}T23:59:59`);
      }
      if (filters.search) {
        query = query.or(`record_title.ilike.%${filters.search}%,action.ilike.%${filters.search}%`);
      }

      if (!reset && logs.length > 0) {
        query = query.lt('created_at', logs[logs.length - 1].created_at);
      }

      const { data, error } = await query;

      if (error) throw error;

      if (reset) {
        setLogs(data || []);
      } else {
        setLogs(prev => [...prev, ...(data || [])]);
      }

      setHasMore((data || []).length === 50);
    } catch (error) {
      console.error('Failed to load audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (error) throw error;

      // Convert to CSV
      const headers = ['Date', 'User', 'Action', 'Table', 'Record', 'IP Address'];
      const csvContent = [
        headers.join(','),
        ...(data || []).map(log => [
          new Date(log.created_at).toISOString(),
          log.user?.email || 'System',
          log.action,
          log.table_name,
          log.record_title || log.record_id,
          log.ip_address || ''
        ].map(field => `"${field}"`).join(','))
      ].join('\n');

      // Download
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-log-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export logs:', error);
    }
  };

  const getActionBadge = (action: string) => {
    const color = actionColors[action as keyof typeof actionColors] || 'gray';
    const statusMap = {
      green: 'published',
      blue: 'in_review',
      red: 'archived',
      purple: 'published',
      gray: 'draft'
    };
    return <StatusBadge status={statusMap[color as keyof typeof statusMap]} />;
  };

  const columns = [
    {
      key: 'created_at' as keyof AuditLog,
      label: 'Date',
      sortable: true,
      render: (value: string) => (
        <div>
          <div className="text-sm font-medium text-gray-900">
            {new Date(value).toLocaleDateString()}
          </div>
          <div className="text-sm text-gray-500">
            {new Date(value).toLocaleTimeString()}
          </div>
        </div>
      )
    },
    {
      key: 'user' as keyof AuditLog,
      label: 'User',
      render: (user: AuditLog['user']) => (
        <div className="flex items-center">
          <User className="w-4 h-4 text-gray-400 mr-2" />
          <span className="text-sm text-gray-900">
            {user?.email || 'System'}
          </span>
        </div>
      )
    },
    {
      key: 'action' as keyof AuditLog,
      label: 'Action',
      render: (value: string) => (
        <div className="flex items-center space-x-2">
          {getActionBadge(value)}
          <span className="text-sm font-medium capitalize">{value}</span>
        </div>
      )
    },
    {
      key: 'table_name' as keyof AuditLog,
      label: 'Resource',
      render: (value: string, row: AuditLog) => (
        <div>
          <div className="flex items-center">
            <Database className="w-4 h-4 text-gray-400 mr-2" />
            <span className="text-sm font-medium text-gray-900">
              {tableLabels[value as keyof typeof tableLabels] || value}
            </span>
          </div>
          {row.record_title && (
            <div className="text-sm text-gray-500 mt-1">
              {row.record_title}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'ip_address' as keyof AuditLog,
      label: 'IP Address',
      render: (value?: string) => (
        <span className="text-sm text-gray-600 font-mono">
          {value || '—'}
        </span>
      )
    },
    {
      key: 'id' as keyof AuditLog,
      label: 'Details',
      render: (_: string, row: AuditLog) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            // TODO: Show details modal
            console.log('Audit log details:', row);
          }}
        >
          <Eye className="w-4 h-4" />
        </Button>
      )
    }
  ];

  return (
    <div className="p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
            <p className="mt-1 text-sm text-gray-600">
              Track all actions performed in your workspace.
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
            <Button
              variant="secondary"
              onClick={exportLogs}
            >
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-6 bg-white rounded-lg border border-gray-200 p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <Input
                placeholder="Search..."
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                icon={<Search className="w-4 h-4" />}
              />

              <select
                value={filters.action}
                onChange={(e) => setFilters(prev => ({ ...prev, action: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
              >
                <option value="">All actions</option>
                {Object.keys(actionColors).map(action => (
                  <option key={action} value={action}>
                    {action.charAt(0).toUpperCase() + action.slice(1)}
                  </option>
                ))}
              </select>

              <select
                value={filters.table_name}
                onChange={(e) => setFilters(prev => ({ ...prev, table_name: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
              >
                <option value="">All resources</option>
                {Object.entries(tableLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <input
                type="date"
                placeholder="From date"
                value={filters.date_from}
                onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
              />

              <input
                type="date"
                placeholder="To date"
                value={filters.date_to}
                onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow">
        {loading && logs.length === 0 ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={logs}
              getRowId={(row) => row.id}
              emptyMessage="No audit logs found."
            />
            <Pagination
              hasMore={hasMore}
              loading={loading}
              onLoadMore={() => loadLogs(false)}
              currentCount={logs.length}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default AuditLogPage;