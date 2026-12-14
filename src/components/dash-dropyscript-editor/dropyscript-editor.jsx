import React, {useState, useEffect} from 'react';
import PropTypes from 'prop-types';
import Editor, {loader} from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import 'monaco-editor/esm/vs/editor/editor.all.js';

import LoadingSpinner from '../tw-loading-spinner/spinner.jsx';

import {register} from './dropyscript-syntax.js';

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

const beforeMount = api => {
    if (!api.languages.getLanguages().some(language => language.id === 'goboscript')) {
        register(api);
    }

    api.editor.defineTheme('goboscript-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [{token: 'support.function.builtin.goboscript', foreground: 'DCDCAA'}],
        colors: {}
    });
};

const DropyscriptEditor = ({active, dark, editingTargetId, revision, vm}) => {
    const [files, setFiles] = useState(null);
    const [error, setError] = useState(null);
    const [readOnly, setReadOnly] = useState(false);
    const wasmURL = new URL('goboscript/', window.location.href);
    const hasDraft = React.useRef(false);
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
        if (!active || hasDraft.current) return;

        let cancelled = false;
        setError(null);
        setFiles(null);

        vm.decompileGoboscript(wasmURL)
            .then(projectFiles => {
                if (!cancelled && !hasDraft.current) setFiles(projectFiles);
            })
            .catch(reason => {
                if (!cancelled && !hasDraft.current) setError(reason.message || String(reason));
            });

        return () => {
            cancelled = true;
        };
    }, [active, vm]);

    useEffect(() => {
        if (active || !hasDraft.current) return;

        let cancelled = false;
        setError(null);

        vm.compileGoboscript(wasmURL, files)
            .then(async data => {
                // TODO: Apply artifact to logs
                if (!cancelled) await vm.loadProject(data.sb3);
                hasDraft.current = false;
            })
            .catch(reason => {
                if (!cancelled) setError(reason.message || String(reason));
            });

        return () => {
            cancelled = true;
        };
    }, [active, vm]);

    useEffect(() => () => {
        for (const model of monaco.editor.getModels()) {
            if (model.uri.toString().startsWith(modelPrefix)) model.dispose();
        }
    }, [modelPrefix]);

    if (error) return <p role="alert">{error}</p>;
    if (!files) return <LoadingSpinner />;

    const target = vm.runtime.getTargetById(editingTargetId);
    const filePath = target && !target.isStage ? `${target.getName()}.gs` : 'stage.gs';
    const text = files[filePath];

    if (typeof text !== 'string') {
        return <p role="status">{`Source unavailable for ${filePath}`}</p>;
    }

    return (
        <Editor
            beforeMount={beforeMount}
            height="100%"
            language="goboscript"
            options={{...options, readOnly}}
            path={modelPrefix + encodeURIComponent(filePath)}
            saveViewState
            theme={dark ? 'goboscript-dark' : 'vs'}
            value={text}
            // eslint-disable-next-line react/jsx-no-bind
            onChange={value => {
                if (readOnly || typeof value !== 'string') return;
                hasDraft.current = true;
                setFiles(current => ({...current, [filePath]: value}));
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
