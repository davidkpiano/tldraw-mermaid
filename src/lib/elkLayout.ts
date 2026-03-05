import ELK from 'elkjs/lib/elk.bundled.js';
import type { Graph, GraphNode, GraphEdge } from '@statelyai/graph';

const elk = new ELK();

const DEFAULT_NODE_WIDTH = 160;
const DEFAULT_NODE_HEIGHT = 60;

function getElkDirection(graph: Graph): string {
	switch (graph.direction) {
		case 'left':
			return 'LEFT';
		case 'right':
			return 'RIGHT';
		case 'up':
			return 'UP';
		default:
			return 'DOWN';
	}
}

function getLayoutOptions(graph: Graph): Record<string, string> {
	const diagramType = (graph.data as { diagramType?: string })?.diagramType;

	if (diagramType === 'mindmap') {
		return {
			'elk.algorithm': 'mrtree',
			'elk.spacing.nodeNode': '30',
			'elk.mrtree.spacing.nodeNode': '30',
			'elk.direction': 'RIGHT',
			'elk.padding': '[top=20,left=20,bottom=20,right=20]',
		};
	}

	return {
		'elk.algorithm': 'layered',
		'elk.direction': getElkDirection(graph),
		'elk.spacing.nodeNode': '40',
		'elk.layered.spacing.nodeNodeBetweenLayers': '60',
		'elk.padding': '[top=20,left=20,bottom=20,right=20]',
	};
}

export async function layoutGraph(
	graph: Graph
): Promise<{ nodes: (GraphNode & { x: number; y: number; width: number; height: number })[]; edges: GraphEdge[] }> {
	// Build ELK graph
	const elkGraph = {
		id: 'root',
		layoutOptions: getLayoutOptions(graph),
		children: graph.nodes.map((node) => ({
			id: node.id,
			width: node.width ?? DEFAULT_NODE_WIDTH,
			height: node.height ?? DEFAULT_NODE_HEIGHT,
			labels: [{ text: node.label }],
		})),
		edges: graph.edges.map((edge) => ({
			id: edge.id,
			sources: [edge.sourceId],
			targets: [edge.targetId],
			labels: edge.label ? [{ text: edge.label }] : [],
		})),
	};

	const result = await elk.layout(elkGraph);

	// Merge positions back onto graph nodes
	const laidOutNodes = graph.nodes.map((node) => {
		const elkNode = result.children?.find((c) => c.id === node.id);
		return {
			...node,
			x: elkNode?.x ?? 0,
			y: elkNode?.y ?? 0,
			width: elkNode?.width ?? node.width ?? DEFAULT_NODE_WIDTH,
			height: elkNode?.height ?? node.height ?? DEFAULT_NODE_HEIGHT,
		};
	});

	return { nodes: laidOutNodes, edges: graph.edges };
}
