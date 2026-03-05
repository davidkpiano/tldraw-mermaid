import { Editor, createShapeId, toRichText, IndexKey } from 'tldraw';
import type { Graph } from '@statelyai/graph';
import type { SequenceEdgeData } from '@statelyai/graph/mermaid';

const ACTOR_W = 120;
const ACTOR_H = 50;
const MIN_COL_GAP = 180;
const MSG_GAP_Y = 60;
const LIFELINE_PAD_TOP = 30;
const LIFELINE_PAD_BOTTOM = 40;
const CHAR_WIDTH = 7.5; // rough estimate for label width
const LABEL_PADDING = 60;

export function isSequenceGraph(graph: Graph): boolean {
	return (graph.data as { diagramType?: string })?.diagramType === 'sequence';
}

export function renderSequenceToTldraw(editor: Editor, graph: Graph) {
	const actors = graph.nodes;
	const messages = graph.edges.filter(
		(e) => (e.data as SequenceEdgeData)?.kind === 'message'
	);

	if (actors.length === 0) return;

	// Build actor index map
	const actorIndex = new Map<string, number>();
	actors.forEach((a, i) => actorIndex.set(a.id, i));

	// Compute column gaps based on message labels between adjacent actors
	const colGaps = new Array(Math.max(actors.length - 1, 0)).fill(MIN_COL_GAP);
	for (const msg of messages) {
		const si = actorIndex.get(msg.sourceId);
		const ti = actorIndex.get(msg.targetId);
		if (si === undefined || ti === undefined) continue;

		const lo = Math.min(si, ti);
		const hi = Math.max(si, ti);
		if (lo === hi) continue;

		const labelW = (msg.label?.length ?? 0) * CHAR_WIDTH + LABEL_PADDING;
		// Distribute label width across spanned columns
		const spanCount = hi - lo;
		const perCol = labelW / spanCount;
		for (let c = lo; c < hi; c++) {
			colGaps[c] = Math.max(colGaps[c], perCol);
		}
	}

	// Compute actor X centers (cumulative gaps)
	const actorX: number[] = [];
	let x = ACTOR_W / 2;
	for (let i = 0; i < actors.length; i++) {
		actorX.push(x);
		if (i < colGaps.length) x += colGaps[i];
	}

	// Compute message Y positions
	const msgY: number[] = [];
	let y = ACTOR_H + LIFELINE_PAD_TOP;
	for (let i = 0; i < messages.length; i++) {
		msgY.push(y);
		y += MSG_GAP_Y;
	}
	const lifelineBottom = y + LIFELINE_PAD_BOTTOM;

	// --- Create shapes ---
	const shapes: Parameters<Editor['createShapes']>[0] = [];
	const bindings: Parameters<Editor['createBindings']>[0] = [];

	// Actor boxes
	for (let i = 0; i < actors.length; i++) {
		const actor = actors[i];
		const id = createShapeId(`seq-actor-${actor.id}`);
		shapes.push({
			id,
			type: 'geo',
			x: actorX[i] - ACTOR_W / 2,
			y: 0,
			props: {
				geo: 'rectangle',
				w: ACTOR_W,
				h: ACTOR_H,
				color: 'blue',
				fill: 'semi',
				dash: 'draw',
				size: 'm',
				richText: toRichText(actor.label || actor.id),
			},
		});
	}

	// Lifelines (vertical line shapes)
	for (let i = 0; i < actors.length; i++) {
		const actor = actors[i];
		const lineId = createShapeId(`seq-life-${actor.id}`);
		shapes.push({
			id: lineId,
			type: 'line',
			x: actorX[i],
			y: ACTOR_H,
			props: {
				color: 'grey',
				dash: 'dashed',
				size: 's',
				points: {
					a1: { id: 'a1', index: 'a1' as IndexKey, x: 0, y: 0 },
					a2: { id: 'a2', index: 'a2' as IndexKey, x: 0, y: lifelineBottom - ACTOR_H },
				},
			},
		});
	}

	// Messages (arrows with explicit start/end, bound to lifelines)
	for (let i = 0; i < messages.length; i++) {
		const msg = messages[i];
		const si = actorIndex.get(msg.sourceId);
		const ti = actorIndex.get(msg.targetId);
		if (si === undefined || ti === undefined) continue;

		const data = msg.data as SequenceEdgeData | undefined;
		const arrowId = createShapeId(`seq-msg-${i}`);

		const sourceX = actorX[si];
		const targetX = actorX[ti];
		const isSelfMessage = si === ti;

		if (isSelfMessage) {
			// Self-message: loop back arrow
			const loopW = 60;
			shapes.push({
				id: arrowId,
				type: 'arrow',
				x: sourceX,
				y: msgY[i],
				props: {
					start: { x: 0, y: 0 },
					end: { x: 0, y: MSG_GAP_Y * 0.6 },
					bend: -loopW,
					color: 'black',
					dash: data?.stroke === 'dotted' ? 'dashed' : 'draw',
					size: 's',
					arrowheadEnd: mapSeqArrowhead(data),
					arrowheadStart: 'none',
					richText: msg.label ? toRichText(msg.label) : toRichText(''),
				},
			});
		} else {
			shapes.push({
				id: arrowId,
				type: 'arrow',
				x: sourceX,
				y: msgY[i],
				props: {
					start: { x: 0, y: 0 },
					end: { x: targetX - sourceX, y: 0 },
					color: 'black',
					dash: data?.stroke === 'dotted' ? 'dashed' : 'draw',
					size: 's',
					arrowheadEnd: mapSeqArrowhead(data),
					arrowheadStart: 'none',
					richText: msg.label ? toRichText(msg.label) : toRichText(''),
				},
			});
		}
	}

	editor.createShapes(shapes);
	if (bindings.length) editor.createBindings(bindings);

	// Group all shapes and select the group
	const shapeIds = shapes.map((s) => s.id!);
	editor.select(...shapeIds);
	editor.groupShapes(editor.getSelectedShapeIds());

	editor.zoomToFit({ animation: { duration: 300 } });
}

function mapSeqArrowhead(
	data?: SequenceEdgeData
): 'arrow' | 'triangle' | 'none' {
	if (!data) return 'arrow';
	if (data.arrowType === 'open') return 'triangle';
	if (data.arrowType === 'cross') return 'none';
	return 'arrow';
}
