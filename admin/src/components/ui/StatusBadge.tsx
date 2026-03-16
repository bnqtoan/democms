import React from 'react';

type EntryStatus = 'draft' | 'in_review' | 'published' | 'archived';

interface StatusBadgeProps {
  status: EntryStatus;
  className?: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const config = {
    draft: {
      bg: 'bg-gray-100',
      text: 'text-gray-800',
      label: 'Draft'
    },
    in_review: {
      bg: 'bg-yellow-100',
      text: 'text-yellow-800',
      label: 'In Review'
    },
    published: {
      bg: 'bg-green-100',
      text: 'text-green-800',
      label: 'Published'
    },
    archived: {
      bg: 'bg-red-100',
      text: 'text-red-800',
      label: 'Archived'
    }
  };

  const { bg, text, label } = config[status];

  return (
    <span className={`
      inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
      ${bg} ${text} ${className}
    `}>
      {label}
    </span>
  );
};

export default StatusBadge;