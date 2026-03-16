import React, { useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';

interface Workspace {
  id: string;
  name: string;
  slug: string;
}

const WorkspaceSelector: React.FC = () => {
  const { workspace, workspaces, switchWorkspace } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [newWorkspace, setNewWorkspace] = useState({
    name: '',
    slug: ''
  });

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);

    try {
      const { data, error } = await supabase
        .from('workspaces')
        .insert({
          name: newWorkspace.name,
          slug: newWorkspace.slug
        })
        .select()
        .single();

      if (error) throw error;

      // Add current user as admin
      await supabase
        .from('users_workspaces')
        .insert({
          workspace_id: data.id,
          role: 'admin'
        });

      await switchWorkspace(data.id);
      setShowCreateModal(false);
      setNewWorkspace({ name: '', slug: '' });
    } catch (error: any) {
      console.error('Failed to create workspace:', error);
    } finally {
      setCreateLoading(false);
    }
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <span className="truncate">{workspace?.name || 'Select Workspace'}</span>
          <ChevronDown className="w-4 h-4 ml-2 flex-shrink-0" />
        </button>

        {isOpen && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg">
            <div className="py-1">
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  onClick={() => {
                    switchWorkspace(ws.id);
                    setIsOpen(false);
                  }}
                  className={`
                    w-full px-3 py-2 text-left text-sm hover:bg-gray-100
                    ${workspace?.id === ws.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}
                  `}
                >
                  {ws.name}
                </button>
              ))}
              <div className="border-t border-gray-200 mt-1 pt-1">
                <button
                  onClick={() => {
                    setShowCreateModal(true);
                    setIsOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-sm text-blue-600 hover:bg-blue-50 flex items-center"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Workspace
                </button>
              </div>
            </div>
          </div>
        )}

        {isOpen && (
          <div
            className="fixed inset-0 z-0"
            onClick={() => setIsOpen(false)}
          />
        )}
      </div>

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Workspace"
        size="md"
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <Input
            label="Workspace Name"
            value={newWorkspace.name}
            onChange={(e) => {
              const name = e.target.value;
              setNewWorkspace({
                name,
                slug: generateSlug(name)
              });
            }}
            required
            placeholder="My Company"
          />

          <Input
            label="Slug"
            value={newWorkspace.slug}
            onChange={(e) => setNewWorkspace(prev => ({
              ...prev,
              slug: e.target.value
            }))}
            required
            placeholder="my-company"
            pattern="^[a-z0-9-]+$"
            title="Only lowercase letters, numbers, and hyphens are allowed"
          />

          <div className="flex justify-end space-x-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={createLoading}
            >
              Create Workspace
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default WorkspaceSelector;