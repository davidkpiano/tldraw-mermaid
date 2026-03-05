import { useState, useCallback } from 'react';
import { useEditor } from 'tldraw';
import { parseMermaid, detectDiagramType } from '../lib/parseMermaid';
import { layoutGraph } from '../lib/elkLayout';
import { renderGraphToTldraw } from '../lib/renderToTldraw';
import { isSequenceGraph, renderSequenceToTldraw } from '../lib/renderSequence';

const EXAMPLES: Record<string, string> = {
	flowchart: `flowchart TD
    A[Start] --> B{Is it working?}
    B -->|Yes| C[Great!]
    B -->|No| D[Debug]
    D --> B
    C --> E((End))`,
	stateDiagram: `stateDiagram-v2
    [*] --> Idle
    Idle --> Loading : fetch
    Loading --> Success : resolve
    Loading --> Error : reject
    Error --> Loading : retry
    Success --> [*]`,
	sequence: `sequenceDiagram
    participant Alice
    participant Bob
    participant Charlie
    Alice->>Bob: Hello Bob!
    Bob->>Charlie: Hi Charlie
    Charlie-->>Bob: Hey Bob
    Bob-->>Alice: All good!`,
	class: `classDiagram
    class Animal {
        +String name
        +eat() void
    }
    class Dog {
        +bark() void
    }
    class Cat {
        +meow() void
    }
    Animal <|-- Dog
    Animal <|-- Cat`,
	ER: `erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ LINE_ITEM : contains
    CUSTOMER }|--|{ ADDRESS : "lives at"`,
	mindmap: `mindmap
  Root
    Branch A
      Leaf 1
      Leaf 2
    Branch B
      Leaf 3`,
	block: `block-beta
    columns 3
    a["Input"] b["Process"] c["Output"]
    a --> b
    b --> c`,
};

export function ImportDialog({
	open,
	onClose,
}: {
	open: boolean;
	onClose: () => void;
}) {
	const editor = useEditor();
	const [input, setInput] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const detectedType = input.trim() ? detectDiagramType(input) : null;

	const handleImport = useCallback(async () => {
		if (!input.trim()) return;
		setError(null);
		setLoading(true);

		try {
			const graph = parseMermaid(input);

			if (isSequenceGraph(graph)) {
				renderSequenceToTldraw(editor, graph);
			} else {
				const { nodes, edges } = await layoutGraph(graph);
				renderGraphToTldraw(editor, nodes, edges);
			}

			onClose();
			setInput('');
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Failed to parse diagram');
		} finally {
			setLoading(false);
		}
	}, [input, editor, onClose]);

	if (!open) return null;

	return (
		<div className="import-overlay" onClick={onClose}>
			<div className="import-dialog" onClick={(e) => e.stopPropagation()}>
				<div className="import-header">
					<h2>Import Mermaid Diagram</h2>
					<button className="import-close" onClick={onClose}>
						&times;
					</button>
				</div>

				<div className="import-examples">
					{Object.entries(EXAMPLES).map(([key, value]) => (
						<button
							key={key}
							className="import-example-btn"
							onClick={() => {
								setInput(value);
								setError(null);
							}}
						>
							{key}
						</button>
					))}
				</div>

				<textarea
					className="import-textarea"
					value={input}
					onChange={(e) => {
						setInput(e.target.value);
						setError(null);
					}}
					placeholder={`Paste your mermaid diagram here...\n\nSupported: flowchart, stateDiagram, sequenceDiagram, classDiagram, erDiagram, mindmap, block-beta`}
					rows={14}
					spellCheck={false}
				/>

				{detectedType && (
					<div className="import-detected">
						Detected: <strong>{detectedType}</strong>
					</div>
				)}

				{error && <div className="import-error">{error}</div>}

				<div className="import-actions">
					<button className="import-cancel" onClick={onClose}>
						Cancel
					</button>
					<button
						className="import-submit"
						onClick={handleImport}
						disabled={!input.trim() || loading}
					>
						{loading ? 'Importing...' : 'Import'}
					</button>
				</div>
			</div>
		</div>
	);
}
