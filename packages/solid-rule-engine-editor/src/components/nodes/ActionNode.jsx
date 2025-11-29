import { createSignal } from 'solid-js';
import { Handle, Position } from 'reactflow';
import { X } from 'lucide-solid';

const ActionNode = ({ data, selected, onRemove }) => {
  const [isEditing, setIsEditing] = createSignal(false);
  const [action, setAction] = createSignal(data.action || '');

  const handleActionChange = (e) => {
    setAction(e.target.value);
    data.onUpdate?.(e.target.value);
  };

  return (
    <div
      class={`px-4 py-2 shadow-lg rounded-lg border-2 min-w-[200px] ${
        selected ? 'border-green-500' : 'border-gray-300'
      } bg-white`}
    >
      <div class="flex justify-between items-center mb-2">
        <span class="font-bold text-sm text-gray-700">Action Node</span>
        {onRemove && (
          <button
            onClick={() => onRemove(data.id)}
            class="text-red-500 hover:text-red-700"
          >
            <X size={16} />
          </button>
        )}
      </div>
      {isEditing() ? (
        <input
          type="text"
          value={action()}
          onChange={handleActionChange}
          onBlur={() => setIsEditing(false)}
          autoFocus
          class="w-full px-2 py-1 border rounded text-sm"
        />
      ) : (
        <div
          onClick={() => setIsEditing(true)}
          class="text-sm text-gray-600 cursor-text p-1 rounded hover:bg-gray-50"
        >
          {action() || 'Click to edit action'}
        </div>
      )}
      <Handle type="target" position={Position.Left} />
    </div>
  );
};

export default ActionNode;
