import { For } from 'solid-js';
import { Filter, Play } from 'lucide-solid';

const nodeTypes = [
  {
    type: 'condition',
    label: 'Condition Node',
    icon: Filter,
    description: 'Add a condition to your rule',
  },
  {
    type: 'action',
    label: 'Action Node',
    icon: Play,
    description: 'Add an action to your rule',
  },
];

const Sidebar = () => {
  const onDragStart = (event, nodeType) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div class="w-64 bg-gray-50 border-r border-gray-200 p-4 overflow-y-auto">
      <h2 class="text-lg font-bold mb-4 text-gray-800">Node Library</h2>
      <div class="space-y-2">
        <For each={nodeTypes}>
          {(node) => {
            const Icon = node.icon;
            return (
              <div
                class="p-3 bg-white rounded-lg shadow-sm border border-gray-200 cursor-move hover:shadow-md transition-shadow"
                draggable
                onDragStart={(e) => onDragStart(e, node.type)}
              >
                <div class="flex items-center space-x-2">
                  <Icon size={20} class="text-gray-600" />
                  <div>
                    <div class="font-medium text-sm text-gray-800">{node.label}</div>
                    <div class="text-xs text-gray-500">{node.description}</div>
                  </div>
                </div>
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
};

export default Sidebar;
