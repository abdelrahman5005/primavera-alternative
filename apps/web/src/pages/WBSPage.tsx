import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, ChevronRight, ChevronDown, MoreVertical, Folder, FileText, GripVertical, Trash2, Edit2, Copy } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Dropdown } from '../components/ui/Dropdown';
import { Modal } from '../components/ui/Modal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { clsx } from 'clsx';
import type { WBSNode } from '@primavera/shared';

export function WBSPage() {
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const { currentProject, wbs, fetchProject, isLoading } = useProjectStore();
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingNode, setEditingNode] = useState<WBSNode | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '', parentId: '' });

  useEffect(() => {
    if (projectId) fetchProject(projectId);
    
    // Expand first level by default
    if (wbs.length > 0) {
      const firstLevel = wbs.filter(n => n.level === 1).map(n => n.id);
      setExpandedNodes(new Set(firstLevel));
    }
  }, [projectId, fetchProject, wbs]);

  const toggleExpand = (nodeId: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // API call would go here
      setShowCreateModal(false);
      setFormData({ name: '', description: '', parentId: '' });
    } catch (err) {
      console.error('Failed to create WBS node', err);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // API call would go here
      setEditingNode(null);
    } catch (err) {
      console.error('Failed to update WBS node', err);
    }
  };

  const renderTree = (nodes: WBSNode[], depth = 0) => {
    return nodes.map(node => {
      const children = node.children || [];
      const hasChildren = children.length > 0;
      const isExpanded = expandedNodes.has(node.id);
      const isSelected = selectedNode === node.id;

      return (
        <div key={node.id}>
          <div
            className={clsx(
              'flex items-center gap-1 px-2 py-1.5 rounded cursor-pointer transition-colors',
              isSelected ? 'bg-primary-50' : 'hover:bg-surface-50'
            )}
            style={{ paddingLeft: 8 + depth * 16 }}
            onClick={() => setSelectedNode(node.id)}
          >
            {hasChildren && (
              <button
                onClick={(e) => { e.stopPropagation(); toggleExpand(node.id); }}
                className="p-1 rounded hover:bg-surface-100 transition-colors"
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            )}
            {!hasChildren && <div className="w-6" />}
            
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="font-mono text-xs text-surface-500 w-24 flex-shrink-0">{node.code}</span>
              <span className="truncate font-medium text-surface-900">{node.name}</span>
              {node._count?.activities > 0 && (
                <span className="badge badge-neutral text-xs">{node._count.activities} activities</span>
              )}
              {node.isSummary && <Folder className="w-4 h-4 text-surface-400" />}
              {!node.isSummary && <FileText className="w-4 h-4 text-surface-400" />}
            </div>
            
            <Dropdown
              trigger={
                <button className="p-1 rounded hover:bg-surface-100 transition-colors opacity-0 group-hover:opacity-100">
                  <MoreVertical className="w-4 h-4" />
                </button>
              }
              items={[
                { label: 'Add Child', icon: <Plus className="w-4 h-4" />, onClick: () => { setEditingNode(node); setFormData({ name: '', description: '', parentId: node.id }); setShowCreateModal(true); } },
                { label: 'Edit', icon: <Edit2 className="w-4 h-4" />, onClick: () => { setEditingNode(node); setFormData({ name: node.name, description: node.description || '', parentId: '' }); setShowCreateModal(true); } },
                { label: 'Duplicate', icon: <Copy className="w-4 h-4" />, onClick: () => {} },
                { divider: true },
                { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: () => {}, danger: true },
              ]}
              align="right"
            />
          </div>
          
          {isExpanded && hasChildren && (
            <div className="border-l border-surface-200 ml-6">
              {renderTree(node.children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  if (!currentProject) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Work Breakdown Structure</h1>
          <p className="text-surface-600 mt-1">{currentProject.name} • {currentProject.code}</p>
        </div>
        <Button onClick={() => { setEditingNode(null); setFormData({ name: '', description: '', parentId: '' }); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          Add WBS Element
        </Button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border-b border-surface-200 bg-surface-50">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => { setExpandedNodes(new Set(wbs.filter(n => n.level === 1).map(n => n.id))); }}>
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => { setExpandedNodes(new Set(wbs.map(n => n.id))); }}>
            <ChevronDown className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1" />
        <div className="text-sm text-surface-500">
          {wbs.length} WBS elements
        </div>
      </div>

      {/* WBS Tree */}
      <Card className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto p-4">
          {wbs.length === 0 ? (
            <div className="text-center py-12">
              <Folder className="w-12 h-12 text-surface-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-surface-900 mb-2">No WBS structure yet</h3>
              <p className="text-surface-600 mb-4">Create your first WBS element to organize the project</p>
              <Button onClick={() => { setEditingNode(null); setFormData({ name: '', description: '', parentId: '' }); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
                Add WBS Element
              </Button>
            </div>
          ) : (
            <div>{renderTree(wbs.filter(n => n.level === 1))}</div>
          )}
        </div>
      </Card>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => { setShowCreateModal(false); setEditingNode(null); setFormData({ name: '', description: '', parentId: '' }); }}
        title={editingNode ? 'Edit WBS Element' : 'Create WBS Element'}
        size="md"
      >
        <form onSubmit={editingNode ? handleEdit : handleCreate} className="space-y-4">
          {editingNode && (
            <Input
              label="WBS Code"
              value={editingNode.code}
              disabled
              helperText="Code is automatically generated based on hierarchy"
            />
          )}
          <Input
            label="Name *"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Enter WBS element name"
            required
          />
          <Textarea
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Optional description"
            rows={3}
          />
          <Input
            label="Parent WBS"
            value={formData.parentId ? wbs.find(n => n.id === formData.parentId)?.name || '' : 'Root Level'}
            disabled
            helperText={editingNode ? 'Change parent by dragging in tree view' : 'Select parent before opening modal'}
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => { setShowCreateModal(false); setEditingNode(null); setFormData({ name: '', description: '', parentId: '' }); }}>
              Cancel
            </Button>
            <Button type="submit">
              {editingNode ? 'Save Changes' : 'Create Element'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}