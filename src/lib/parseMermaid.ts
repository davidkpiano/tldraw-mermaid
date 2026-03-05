import {
	fromMermaidFlowchart,
	fromMermaidState,
	fromMermaidSequence,
	fromMermaidClass,
	fromMermaidER,
	fromMermaidMindmap,
	fromMermaidBlock,
} from '@statelyai/graph/mermaid';
import type { Graph } from '@statelyai/graph';

export type DiagramType =
	| 'flowchart'
	| 'stateDiagram'
	| 'sequenceDiagram'
	| 'classDiagram'
	| 'erDiagram'
	| 'mindmap'
	| 'block';

export function detectDiagramType(input: string): DiagramType | null {
	const trimmed = input.trim();
	if (/^(flowchart|graph)\s/i.test(trimmed)) return 'flowchart';
	if (/^stateDiagram/i.test(trimmed)) return 'stateDiagram';
	if (/^sequenceDiagram/i.test(trimmed)) return 'sequenceDiagram';
	if (/^classDiagram/i.test(trimmed)) return 'classDiagram';
	if (/^erDiagram/i.test(trimmed)) return 'erDiagram';
	if (/^mindmap/i.test(trimmed)) return 'mindmap';
	if (/^block-beta/i.test(trimmed)) return 'block';
	return null;
}

export function parseMermaid(input: string): Graph {
	const type = detectDiagramType(input);
	if (!type) {
		throw new Error(
			'Unsupported diagram type. Supported: flowchart, stateDiagram, sequenceDiagram, classDiagram, erDiagram, mindmap, block-beta'
		);
	}

	switch (type) {
		case 'flowchart':
			return fromMermaidFlowchart(input);
		case 'stateDiagram':
			return fromMermaidState(input);
		case 'sequenceDiagram':
			return fromMermaidSequence(input);
		case 'classDiagram':
			return fromMermaidClass(input);
		case 'erDiagram':
			return fromMermaidER(input);
		case 'mindmap':
			return fromMermaidMindmap(input);
		case 'block':
			return fromMermaidBlock(input);
	}
}
