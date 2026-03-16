import React, { useState, useEffect } from 'react';
import { Plus, UserPlus, Shield, Trash2, Mail } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase';

interface WorkspaceMember {
  id: string;
  user: {
    id: string;
    email: string;
    full_name?: string;
  };
  role: 'super_admin' | 'admin' | 'editor' | 'viewer';
  joined_at: string;
  last_active_at?: string;
}

interface PendingInvite {
  id: string;
  email: string;
  role: string;
  created_at: string;
  expires_at: string;
}

const roleHierarchy = {
  super_admin: { label: 'Super Admin', color: 'red', level: 4 },
  admin: { label: 'Admin', color: 'purple', level: 3 },
  editor: { label: 'Editor', color: 'blue', level: 2 },
  viewer: { label: 'Viewer', color: 'gray', level: 1 }
};

const MembersPage: React.FC = () => {
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [inviteData, setInviteData] = useState({
    email: '',
    role: 'viewer' as keyof typeof roleHierarchy
  });

  useEffect(() => {
    loadMembers();
    loadPendingInvites();
  }, []);

  const loadMembers = async () => {
    try {
      const { data, error } = await supabase
        .from('users_workspaces')
        .select(`
          id,
          role,
          joined_at,
          last_active_at,
          user:users (
            id,
            email,
            full_name
          )
        `)
        .order('joined_at', { ascending: false });

      if (error) throw error;
      setMembers(data || []);
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  };

  const loadPendingInvites = async () => {
    try {
      const { data, error } = await supabase
        .from('workspace_invites')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPendingInvites(data || []);
    } catch (error) {
      console.error('Failed to load pending invites:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Check if user already exists
      const { data: existingMember } = await supabase
        .from('users_workspaces')
        .select('id')
        .eq('user.email', inviteData.email)
        .single();

      if (existingMember) {
        alert('This user is already a member of the workspace.');
        return;
      }

      // Create invite
      const { error } = await supabase
        .from('workspace_invites')
        .insert({
          email: inviteData.email,
          role: inviteData.role,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
        });

      if (error) throw error;

      // TODO: Send invitation email

      await loadPendingInvites();
      setShowInviteModal(false);
      setInviteData({ email: '', role: 'viewer' });
    } catch (error) {
      console.error('Failed to send invite:', error);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    if (!confirm('Are you sure you want to change this member\'s role?')) return;

    try {
      const { error } = await supabase
        .from('users_workspaces')
        .update({ role: newRole })
        .eq('id', memberId);

      if (error) throw error;
      await loadMembers();
    } catch (error) {
      console.error('Failed to update role:', error);
    }
  };

  const handleRemoveMember = async (member: WorkspaceMember) => {
    if (!confirm(`Are you sure you want to remove ${member.user.email} from the workspace?`)) return;

    try {
      const { error } = await supabase
        .from('users_workspaces')
        .delete()
        .eq('id', member.id);

      if (error) throw error;
      await loadMembers();
    } catch (error) {
      console.error('Failed to remove member:', error);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      const { error } = await supabase
        .from('workspace_invites')
        .delete()
        .eq('id', inviteId);

      if (error) throw error;
      await loadPendingInvites();
    } catch (error) {
      console.error('Failed to revoke invite:', error);
    }
  };

  const memberColumns = [
    {
      key: 'user' as keyof WorkspaceMember,
      label: 'Member',
      render: (user: WorkspaceMember['user']) => (
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
              <span className="text-sm font-medium text-white">
                {user.email[0].toUpperCase()}
              </span>
            </div>
          </div>
          <div className="ml-3">
            <div className="text-sm font-medium text-gray-900">
              {user.full_name || user.email}
            </div>
            {user.full_name && (
              <div className="text-sm text-gray-500">{user.email}</div>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'role' as keyof WorkspaceMember,
      label: 'Role',
      render: (role: WorkspaceMember['role'], row: WorkspaceMember) => (
        <select
          value={role}
          onChange={(e) => handleRoleChange(row.id, e.target.value)}
          className="text-sm border-gray-300 rounded-md"
        >
          {Object.entries(roleHierarchy).map(([key, config]) => (
            <option key={key} value={key}>
              {config.label}
            </option>
          ))}
        </select>
      )
    },
    {
      key: 'joined_at' as keyof WorkspaceMember,
      label: 'Joined',
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleDateString()}
        </span>
      )
    },
    {
      key: 'last_active_at' as keyof WorkspaceMember,
      label: 'Last Active',
      render: (value?: string) => (
        <span className="text-sm text-gray-600">
          {value ? new Date(value).toLocaleDateString() : 'Never'}
        </span>
      )
    },
    {
      key: 'id' as keyof WorkspaceMember,
      label: 'Actions',
      render: (_: string, row: WorkspaceMember) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleRemoveMember(row)}
        >
          <Trash2 className="w-4 h-4 text-red-600" />
        </Button>
      )
    }
  ];

  const inviteColumns = [
    {
      key: 'email' as keyof PendingInvite,
      label: 'Email',
      render: (value: string) => (
        <div className="flex items-center">
          <Mail className="w-4 h-4 text-gray-400 mr-2" />
          <span className="text-sm text-gray-900">{value}</span>
        </div>
      )
    },
    {
      key: 'role' as keyof PendingInvite,
      label: 'Role',
      render: (value: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
          {roleHierarchy[value as keyof typeof roleHierarchy]?.label || value}
        </span>
      )
    },
    {
      key: 'expires_at' as keyof PendingInvite,
      label: 'Expires',
      render: (value: string) => (
        <span className="text-sm text-gray-600">
          {new Date(value).toLocaleDateString()}
        </span>
      )
    },
    {
      key: 'id' as keyof PendingInvite,
      label: 'Actions',
      render: (id: string) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleRevokeInvite(id)}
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
            <h1 className="text-2xl font-bold text-gray-900">Workspace Members</h1>
            <p className="mt-1 text-sm text-gray-600">
              Manage who has access to your workspace and their permissions.
            </p>
          </div>
          <Button onClick={() => setShowInviteModal(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Invite Member
          </Button>
        </div>
      </div>

      {/* Members Table */}
      <div className="mb-8">
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Members</h2>
          </div>
          <DataTable
            columns={memberColumns}
            data={members}
            getRowId={(row) => row.id}
            emptyMessage="No members in this workspace."
          />
        </div>
      </div>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <div className="mb-8">
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Pending Invitations</h2>
            </div>
            <DataTable
              columns={inviteColumns}
              data={pendingInvites}
              getRowId={(row) => row.id}
              emptyMessage="No pending invitations."
            />
          </div>
        </div>
      )}

      {/* Role Information */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Role Permissions</h2>
        </div>
        <div className="px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(roleHierarchy).map(([key, config]) => (
              <div key={key} className="flex items-start">
                <Shield className="w-5 h-5 text-gray-400 mr-3 mt-1" />
                <div>
                  <h3 className="font-medium text-gray-900">{config.label}</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {key === 'super_admin' && 'Full workspace access, including member management'}
                    {key === 'admin' && 'Manage content types, entries, and workspace settings'}
                    {key === 'editor' && 'Create and edit content entries'}
                    {key === 'viewer' && 'Read-only access to published content'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      <Modal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        title="Invite Member"
      >
        <form onSubmit={handleInvite} className="space-y-6">
          <Input
            label="Email Address"
            type="email"
            value={inviteData.email}
            onChange={(e) => setInviteData(prev => ({ ...prev, email: e.target.value }))}
            required
            placeholder="member@example.com"
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role
            </label>
            <select
              value={inviteData.role}
              onChange={(e) => setInviteData(prev => ({ ...prev, role: e.target.value as any }))}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              {Object.entries(roleHierarchy).map(([key, config]) => (
                <option key={key} value={key}>
                  {config.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
            <p className="text-sm text-blue-700">
              An invitation email will be sent to the provided address with instructions
              to join the workspace.
            </p>
          </div>

          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowInviteModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MembersPage;