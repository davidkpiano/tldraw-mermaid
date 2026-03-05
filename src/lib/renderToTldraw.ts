import { Editor, createShapeId, createBindingId, toRichText } from 'tldraw';
import type { GraphNode, GraphEdge } from '@statelyai/graph';
import type {
	FlowchartEdgeData,
	ClassEdgeData,
	EREdgeData,
} from '@statelyai/graph/mermaid';

type LayoutNode = GraphNode & { x: number; y: number; width: number; height: number };

type TldrawGeo =
	| 'rectangle'
	| 'ellipse'
	| 'triangle'
	| 'diamond'
	| 'pentagon'
	| 'hexagon'
	| 'star'
	| 'cloud'
	| 'oval'
	| 'trapezoid'
	| 'rhombus'
	| 'octagon';

type TldrawColor =
	| 'black'
	| 'blue'
	| 'red'
	| 'green'
	| 'yellow'
	| 'orange'
	| 'violet'
	| 'grey'
	| 'light-blue'
	| 'light-green'
	| 'light-red'
	| 'light-violet';

type TldrawDash = 'solid' | 'dashed' | 'dotted' | 'draw';
type TldrawFill = 'solid' | 'semi' | 'none' | 'pattern';

function mapShapeToGeo(shape?: string): TldrawGeo {
	switch (shape) {
		case 'circle':
		case 'double-circle':
		case 'start':
		case 'end':
			return 'ellipse';
		case 'diamond':
		case 'choice':
			return 'diamond';
		case 'hexagon':
			return 'hexagon';
		case 'trapezoid':
		case 'trapezoid-alt':
			return 'trapezoid';
		case 'stadium':
		case 'rounded':
			return 'oval';
		case 'parallelogram':
		case 'parallelogram-alt':
			return 'rhombus';
		case 'cylinder':
		case 'subroutine':
		case 'rectangle':
		case 'asymmetric':
		case 'fork':
		case 'join':
		default:
			return 'rectangle';
	}
}

function mapColor(color?: string): TldrawColor {
	if (!color) return 'black';
	const c = color.toLowerCase();
	if (c.includes('blue')) return 'blue';
	if (c.includes('red')) return 'red';
	if (c.includes('green')) return 'green';
	if (c.includes('yellow')) return 'yellow';
	if (c.includes('orange')) return 'orange';
	if (c.includes('violet') || c.includes('purple')) return 'violet';
	if (c.includes('grey') || c.includes('gray')) return 'grey';
	return 'black';
}

function getNodeFill(shape?: string): TldrawFill {
	if (shape === 'start' || shape === 'end') return 'solid';
	return 'semi';
}

function getNodeSize(shape?: string): { w: number; h: number } {
	if (shape === 'start' || shape === 'end') return { w: 40, h: 40 };
	if (shape === 'fork' || shape === 'join') return { w: 160, h: 10 };
	if (shape === 'choice') return { w: 50, h: 50 };
	return { w: 160, h: 60 };
}

function mapEdgeDash(edge: GraphEdge): TldrawDash {
	const data = edge.data as FlowchartEdgeData | undefined;
	if (data?.stroke === 'dotted') return 'dotted';
	if (data?.stroke === 'thick') return 'solid';

	// Class diagram: dashed for dependency/realization
	const classData = edge.data as ClassEdgeData | undefined;
	if (
		classData?.relationType === 'dependency' ||
		classData?.relationType === 'realization' ||
		classData?.relationType === 'dashed'
	)
		return 'dashed';

	return 'draw';
}

type TldrawArrowhead = 'arrow' | 'triangle' | 'diamond' | 'none';

function mapArrowheadEnd(edge: GraphEdge): TldrawArrowhead {
	const flowData = edge.data as FlowchartEdgeData | undefined;
	if (flowData?.arrowType === 'none') return 'none';

	const classData = edge.data as ClassEdgeData | undefined;
	if (classData?.relationType === 'inheritance') return 'triangle';
	if (classData?.relationType === 'composition') return 'diamond';
	if (classData?.relationType === 'aggregation') return 'diamond';

	return 'arrow';
}

function mapArrowheadStart(edge: GraphEdge): TldrawArrowhead {
	const flowData = edge.data as FlowchartEdgeData | undefined;
	if (flowData?.startMarker === 'arrow') return 'arrow';

	return 'none';
}

function buildEdgeLabel(edge: GraphEdge): string {
	if (edge.label) return edge.label;

	// ER cardinality labels
	const erData = edge.data as EREdgeData | undefined;
	if (erData?.sourceCardinality || erData?.targetCardinality) {
		const src = formatCardinality(erData.sourceCardinality);
		const tgt = formatCardinality(erData.targetCardinality);
		if (src || tgt) return `${src} → ${tgt}`;
	}

	return '';
}

function formatCardinality(c?: string): string {
	switch (c) {
		case 'one':
			return '1';
		case 'zero-or-one':
			return '0..1';
		case 'zero-or-more':
			return '0..*';
		case 'one-or-more':
			return '1..*';
		default:
			return '';
	}
}

export function renderGraphToTldraw(
	editor: Editor,
	nodes: LayoutNode[],
	edges: GraphEdge[]
) {
	const nodeIdMap = new Map<string, string>();

	// Create geo shapes for nodes
	const shapes: Parameters<Editor['createShapes']>[0] = [];
	const bindings: Parameters<Editor['createBindings']>[0] = [];

	for (const node of nodes) {
		const tldrawId = createShapeId(node.id);
		nodeIdMap.set(node.id, tldrawId);

		const geo = mapShapeToGeo(node.shape);
		const size = getNodeSize(node.shape);
		const w = node.width || size.w;
		const h = node.height || size.h;

		shapes.push({
			id: tldrawId,
			type: 'geo',
			x: node.x,
			y: node.y,
			props: {
				geo,
				w,
				h,
				color: mapColor(node.color),
				fill: getNodeFill(node.shape),
				dash: 'draw' as TldrawDash,
				size: 'm',
				richText: toRichText(node.label || node.id),
			},
		});
	}

	// Create arrow shapes for edges
	for (const edge of edges) {
		const sourceShapeId = nodeIdMap.get(edge.sourceId);
		const targetShapeId = nodeIdMap.get(edge.targetId);
		if (!sourceShapeId || !targetShapeId) continue;

		const arrowId = createShapeId(edge.id);

		const label = buildEdgeLabel(edge);

		shapes.push({
			id: arrowId,
			type: 'arrow',
			x: 0,
			y: 0,
			props: {
				color: mapColor(edge.color),
				dash: mapEdgeDash(edge),
				size: 'm',
				arrowheadStart: mapArrowheadStart(edge),
				arrowheadEnd: mapArrowheadEnd(edge),
				richText: label ? toRichText(label) : toRichText(''),
			},
		});

		// Bind arrow start to source shape
		bindings.push({
			id: createBindingId(`${edge.id}-start`),
			type: 'arrow',
			fromId: arrowId,
			toId: sourceShapeId as any,
			props: {
				terminal: 'start',
				normalizedAnchor: { x: 0.5, y: 0.5 },
				isExact: false,
				isPrecise: false,
				snap: 'none',
			},
		});

		// Bind arrow end to target shape
		bindings.push({
			id: createBindingId(`${edge.id}-end`),
			type: 'arrow',
			fromId: arrowId,
			toId: targetShapeId as any,
			props: {
				terminal: 'end',
				normalizedAnchor: { x: 0.5, y: 0.5 },
				isExact: false,
				isPrecise: false,
				snap: 'none',
			},
		});
	}

	editor.createShapes(shapes);
	editor.createBindings(bindings);

	// Group all shapes and select the group
	const shapeIds = shapes.map((s) => s.id!);
	editor.select(...shapeIds);
	editor.groupShapes(editor.getSelectedShapeIds());

	// Zoom to fit
	editor.zoomToFit({ animation: { duration: 300 } });
}
