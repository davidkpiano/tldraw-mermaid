import { useState, useCallback } from 'react';
import { Tldraw } from 'tldraw';
import { ImportDialog } from './components/ImportDialog';

function TldrawUI() {
	const [dialogOpen, setDialogOpen] = useState(false);
	const openDialog = useCallback(() => setDialogOpen(true), []);
	const closeDialog = useCallback(() => setDialogOpen(false), []);

	return (
		<>
			<button className="import-trigger" onClick={openDialog}>
				Import Mermaid
			</button>
			<ImportDialog open={dialogOpen} onClose={closeDialog} />
		</>
	);
}

function App() {
	return (
		<div style={{ position: 'fixed', inset: 0 }}>
			<Tldraw>
				<TldrawUI />
			</Tldraw>
		</div>
	);
}

export default App;
