import { createSignal, createEffect, onMount, onCleanup } from "solid-js";
import { Rule } from "../types/Rule";
import { Node } from "../types/Node";
import Konva from "konva";
import "konva/types/global";

interface RuleEngineEditorProps {
  rule: Rule;
  onRuleChange?: (rule: Rule) => void;
  users: Record<string, { id: string; name: string; color: string }>;
}

export const RuleEngineEditor = (props: RuleEngineEditorProps) => {
  const [nodes, setNodes] = createSignal<Node[]>(props.rule.nodes);
  const [connections, setConnections] = createSignal(props.rule.connections);
  const [stage, setStage] = createSignal<Konva.Stage | null>(null);
  const [layer, setLayer] = createSignal<Konva.Layer | null>(null);
  const [isDrawingConnection, setIsDrawingConnection] = createSignal(false);
  const [connectionStart, setConnectionStart] = createSignal({ x: 0, y: 0, nodeId: "", portId: "" });
  const [temporaryConnection, setTemporaryConnection] = createSignal<Konva.Line | null>(null);
  
  // Sync local nodes and connections with props
  createEffect(() => {
    setNodes(props.rule.nodes);
    setConnections(props.rule.connections);
  });

  // Initialize Konva stage and layer
  onMount(() => {
    const newStage = new Konva.Stage({
      container: "rule-engine-editor-container",
      width: window.innerWidth,
      height: window.innerHeight
    });
    
    const newLayer = new Konva.Layer();
    newStage.add(newLayer);
    
    setStage(newStage);
    setLayer(newLayer);
    
    // Handle window resize
    const handleResize = () => {
      newStage.width(window.innerWidth);
      newStage.height(window.innerHeight);
    };
    
    // Handle connection drawing
    const handleMouseMove = (e: any) => {
      if (isDrawingConnection() && temporaryConnection()) {
        const position = newStage.getPointerPosition();
        if (position) {
          const start = connectionStart();
          // Update temporary line points with bezier control points
          temporaryConnection()?.setPoints([
            start.x, start.y,
            start.x + 50, start.y,
            position.x - 50, position.y,
            position.x, position.y
          ]);
          newLayer.draw();
        }
      }
    };
    
    const handleMouseUp = (e: any) => {
      if (isDrawingConnection() && temporaryConnection()) {
        // Check if we're over an input port
        const shape = newStage.getIntersection(newStage.getPointerPosition());
        if (shape && shape.id().includes("-input-")) {
          // Parse input port ID
          const [toNodeId, , toPortId] = shape.id().split("-");
          const start = connectionStart();
          
          // Create new connection
          const newConnection: Connection = {
            id: `conn-${Date.now()}`,
            fromNodeId: start.nodeId,
            toNodeId,
            fromPort: start.portId,
            toPort: toPortId
          };
          
          // Update connections state
          setConnections(prevConnections => [...prevConnections, newConnection]);
          
          // Call onRuleChange if provided
          if (props.onRuleChange) {
            props.onRuleChange({
              ...props.rule,
              nodes: nodes(),
              connections: [...connections(), newConnection]
            });
          }
        }
        
        // Clean up temporary connection
        temporaryConnection()?.destroy();
        setTemporaryConnection(null);
        setIsDrawingConnection(false);
        newLayer.draw();
      }
    };
    
    window.addEventListener("resize", handleResize);
    newStage.on("mousemove", handleMouseMove);
    newStage.on("mouseup", handleMouseUp);
    
    // Clean up on unmount
    onCleanup(() => {
      newStage.destroy();
      window.removeEventListener("resize", handleResize);
      newStage.off("mousemove", handleMouseMove);
      newStage.off("mouseup", handleMouseUp);
    });
  });

  // Update Konva scene when nodes or connections change
  createEffect(() => {
    const currentStage = stage();
    const currentLayer = layer();
    
    if (!currentStage || !currentLayer) return;
    
    // Clear all existing shapes and connections
    currentLayer.removeChildren();
    
    // Draw nodes
    nodes().forEach(node => {
      // Draw node background
      const nodeRect = new Konva.Rect({
        id: node.id,
        x: node.position.x,
        y: node.position.y,
        width: 120,
        height: 60 + (Math.max(node.inputs.length, node.outputs.length) * 20),
        fill: node.type === "condition" ? "#f0f0f0" : "#e0f7fa",
        stroke: "#999",
        strokeWidth: 1,
        cornerRadius: 5,
        draggable: true
      });
      
      // Add drag event listeners
      nodeRect.on("dragstart", (e) => {
        // Optional: Store initial position if needed
      });
      
      // Add click event to select node (for deletion)
      nodeRect.on("click", (e) => {
        // Optional: Add selection state
      });
      
      // Add double click event to delete node
      nodeRect.on("dblclick", (e) => {
        const nodeId = e.target.id();
        
        // Remove node from state
        setNodes(prevNodes => prevNodes.filter(node => node.id !== nodeId));
        
        // Remove all connections to/from this node
        setConnections(prevConnections => prevConnections.filter(
          connection => connection.fromNodeId !== nodeId && connection.toNodeId !== nodeId
        ));
        
        // Call onRuleChange if provided
        if (props.onRuleChange) {
          props.onRuleChange({
            ...props.rule,
            nodes: nodes().filter(node => node.id !== nodeId),
            connections: connections().filter(
              connection => connection.fromNodeId !== nodeId && connection.toNodeId !== nodeId
            )
          });
        }
      });
      
      nodeRect.on("dragend", (e) => {
        const nodeId = e.target.id();
        const newX = e.target.x();
        const newY = e.target.y();
        
        // Update node position in state
        setNodes(prevNodes => {
          const updatedNodes = prevNodes.map(prevNode => {
            if (prevNode.id === nodeId) {
              return { ...prevNode, position: { x: newX, y: newY } };
            }
            return prevNode;
          });
          return updatedNodes;
        });
        
        // Call onRuleChange if provided
        if (props.onRuleChange) {
          props.onRuleChange({
            ...props.rule,
            nodes: nodes().map(node => {
              if (node.id === nodeId) {
                return { ...node, position: { x: newX, y: newY } };
              }
              return node;
            }),
            connections: connections()
          });
        }
      });
      
      // Draw node title
      const nodeTitle = new Konva.Text({
        text: node.name,
        x: node.position.x + 8,
        y: node.position.y + 8,
        fontSize: 14,
        fontWeight: "bold",
        fill: "#333"
      });
      
      // Draw input ports
      node.inputs.forEach((port, index) => {
        const portCircle = new Konva.Circle({
          x: node.position.x - 5,
          y: node.position.y + 40 + (index * 20),
          radius: 5,
          fill: "#4caf50",
          stroke: "#333",
          strokeWidth: 1,
          id: `${node.id}-input-${port.id}`
        });
        
        // Add input port label
        const portLabel = new Konva.Text({
          text: port.name,
          x: node.position.x - 60,
          y: node.position.y + 36 + (index * 20),
          fontSize: 12,
          fill: "#333",
          align: "right"
        });
        
        currentLayer.add(portCircle);
        currentLayer.add(portLabel);
      });
      
      // Draw output ports
      node.outputs.forEach((port, index) => {
        const portCircle = new Konva.Circle({
          x: node.position.x + 125,
          y: node.position.y + 40 + (index * 20),
          radius: 5,
          fill: "#2196f3",
          stroke: "#333",
          strokeWidth: 1,
          id: `${node.id}-output-${port.id}`
        });
        
        // Add output port label
        const portLabel = new Konva.Text({
          text: port.name,
          x: node.position.x + 135,
          y: node.position.y + 36 + (index * 20),
          fontSize: 12,
          fill: "#333"
        });
        
        // Add mousedown event to start drawing connection
        portCircle.on("mousedown", (e) => {
          setIsDrawingConnection(true);
          setConnectionStart({
            x: portCircle.x(),
            y: portCircle.y(),
            nodeId: node.id,
            portId: port.id
          });
          
          // Create temporary connection line
          const tempLine = new Konva.Line({
            points: [portCircle.x(), portCircle.y(), portCircle.x(), portCircle.y()],
            stroke: "#555",
            strokeWidth: 2,
            strokeScaleEnabled: false,
            lineCap: "round",
            bezier: true
          });
          
          currentLayer.add(tempLine);
          setTemporaryConnection(tempLine);
          currentLayer.draw();
        });
        
        currentLayer.add(portCircle);
        currentLayer.add(portLabel);
      });
      
      currentLayer.add(nodeRect);
      currentLayer.add(nodeTitle);
    });
    
    // Draw connections
    connections().forEach(connection => {
      const fromNode = nodes().find(n => n.id === connection.fromNodeId);
      const toNode = nodes().find(n => n.id === connection.toNodeId);
      
      if (!fromNode || !toNode) return;
      
      const fromPort = fromNode.outputs.find(p => p.id === connection.fromPort);
      const toPort = toNode.inputs.find(p => p.id === connection.toPort);
      
      if (!fromPort || !toPort) return;
      
      const fromPortIndex = fromNode.outputs.indexOf(fromPort);
      const toPortIndex = toNode.inputs.indexOf(toPort);
      
      const fromX = fromNode.position.x + 125;
      const fromY = fromNode.position.y + 40 + (fromPortIndex * 20);
      
      const toX = toNode.position.x - 5;
      const toY = toNode.position.y + 40 + (toPortIndex * 20);
      
      // Calculate control points for smooth curve
      const controlPoint1X = fromX + 50;
      const controlPoint2X = toX - 50;
      
      const connectionLine = new Konva.Line({
        points: [fromX, fromY, controlPoint1X, fromY, controlPoint2X, toY, toX, toY],
        stroke: "#555",
        strokeWidth: 2,
        strokeScaleEnabled: false,
        lineCap: "round",
        bezier: true
      });
      
      currentLayer.add(connectionLine);
    });
    
    // Draw user cursors
    Object.values(props.users).forEach(user => {
      // For now, just draw a simple circle
      const cursor = new Konva.Circle({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        radius: 6,
        fill: user.color,
        stroke: "white",
        strokeWidth: 2
      });
      
      // Add user name label
      const userNameLabel = new Konva.Text({
        text: user.name,
        x: cursor.x() + 10,
        y: cursor.y() - 8,
        fontSize: 12,
        fill: user.color,
        backgroundColor: "rgba(255, 255, 255, 0.7)",
        padding: 2,
        cornerRadius: 2
      });
      
      currentLayer.add(cursor);
      currentLayer.add(userNameLabel);
    });
    
    // Draw temporary connection when dragging
    // (We'll add this later)
    
    currentLayer.draw();
  });

  return (
    <div 
      id="rule-engine-editor-container" 
      style={{ width: "100vw", height: "100vh", overflow: "hidden", background: "#f8f8f8" }}
    >
      {/* Node creation toolbar */}
      <div style={{ position: "absolute", top: 10, left: 10, zIndex: 1000, background: "white", padding: 10, borderRadius: 5, boxShadow: "0 2px 5px rgba(0,0,0,0.2)" }}>
        <button 
          style={{ marginRight: 10, padding: 5 10, cursor: "pointer" }}
          onClick={() => {
            // Create new condition node
            const newNode: Node = {
              id: `node-${Date.now()}`,
              type: "condition",
              name: "Condition",
              position: { x: Math.random() * (window.innerWidth - 120), y: Math.random() * (window.innerHeight - 100) },
              inputs: [{ id: `in-${Date.now()}`, name: "Input", type: "boolean" }],
              outputs: [{ id: `out-${Date.now()}`, name: "Output", type: "boolean" }],
              properties: {},
              user: "current-user",
              timestamp: new Date().toISOString()
            };
            
            setNodes(prevNodes => [...prevNodes, newNode]);
            
            if (props.onRuleChange) {
              props.onRuleChange({
                ...props.rule,
                nodes: [...nodes(), newNode],
                connections: connections()
              });
            }
          }}
        >
          Add Condition
        </button>
        
        <button 
          style={{ marginRight: 10, padding: 5 10, cursor: "pointer" }}
          onClick={() => {
            // Create new action node
            const newNode: Node = {
              id: `node-${Date.now()}`,
              type: "action",
              name: "Action",
              position: { x: Math.random() * (window.innerWidth - 120), y: Math.random() * (window.innerHeight - 100) },
              inputs: [{ id: `in-${Date.now()}`, name: "Input", type: "boolean" }],
              outputs: [],
              properties: {},
              user: "current-user",
              timestamp: new Date().toISOString()
            };
            
            setNodes(prevNodes => [...prevNodes, newNode]);
            
            if (props.onRuleChange) {
              props.onRuleChange({
                ...props.rule,
                nodes: [...nodes(), newNode],
                connections: connections()
              });
            }
          }}
        >
          Add Action
        </button>
      </div>
    </div>
  );
};