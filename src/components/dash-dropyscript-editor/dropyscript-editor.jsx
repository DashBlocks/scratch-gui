import React, {useState, useEffect} from 'react';
import PropTypes from 'prop-types';
import Editor, {loader} from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import 'monaco-editor/esm/vs/editor/editor.all.js';

import LoadingSpinner from '../tw-loading-spinner/spinner.jsx';

self.MonacoEnvironment = {
    getWorker () {
        return new Worker(new URL('./monaco.worker.js', import.meta.url));
    }
};
loader.config({monaco});

const options = {
    fontSize: 12,
    fontLigatures: true,
    minimap: {enabled: false},
    cursorBlinking: 'smooth',
    renderFinalNewline: 'off',
    automaticLayout: true
};

const DropyscriptEditor = ({active, dark, editingTargetId, revision, vm}) => {
    const [files, setFiles] = useState(null);
    const [error, setError] = useState(null);
    const [readOnly, setReadOnly] = useState(false);
    const hasDraft = React.useRef(false);
    const filesRef = React.useRef(null);
    const modelPrefix = `dash://dropyscript/${revision}/`;

    useEffect(() => {
        const updateReadOnly = () => {
            const session = vm.dashCollaboration;
            setReadOnly(Boolean(session && !session.canEdit()));
        };

        updateReadOnly();
        vm.on('DASH_COLLABORATION_STATUS', updateReadOnly);
        return () => vm.removeListener('DASH_COLLABORATION_STATUS', updateReadOnly);
    }, [vm]);

    useEffect(() => {
        if (!active) return;

        let cancelled = false;
        setError(null);
        setFiles(null);

        const target = vm.runtime.getTargetById(editingTargetId);
        const filePath = (target && !target.isStage) ? target.getName() : 'Stage';

        setFiles(prev => {
            const nextFiles = {...(prev || {})};
            if (typeof nextFiles[filePath] !== 'string') {
                nextFiles[filePath] = '';
            }
            filesRef.current = nextFiles;
            return nextFiles;
        });

        return () => {
            cancelled = true;
        };
    }, [active, vm]);

    if (error) return <p role="alert">{error}</p>;
    if (!files) return <LoadingSpinner />;

    const target = vm.runtime.getTargetById(editingTargetId);
    const filePath = (target && !target.isStage) ? target.getName() : 'Stage';
    const text = files[filePath];

    if (typeof text !== 'string') {
        return <p role="status">{`Source unavailable for ${filePath}`}</p>;
    }

    return (
        <Editor
            height="100%"
            language="dropyscript"
            options={{...options, readOnly}}
            path={modelPrefix + encodeURIComponent(filePath)}
            saveViewState
            theme={dark ? 'vs-dark' : 'vs'}
            value={text}
            // eslint-disable-next-line react/jsx-no-bind
            onChange={value => {
                if (readOnly || typeof value !== 'string') return;
                hasDraft.current = true;
                setError(null);

                const nextFiles = {...filesRef.current, [filePath]: value};
                filesRef.current = nextFiles;
                setFiles(nextFiles);
            }}
        />
    );
};

DropyscriptEditor.propTypes = {
    active: PropTypes.bool.isRequired,
    dark: PropTypes.bool.isRequired,
    editingTargetId: PropTypes.string,
    revision: PropTypes.number.isRequired,
    vm: PropTypes.object.isRequired
};

export default DropyscriptEditor;
