import React from 'react';
import PropTypes from 'prop-types';
import Editor, {loader} from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import 'monaco-editor/esm/vs/editor/editor.all.js';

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

const DropyscriptEditor = ({active, basePath, dark, editingTargetId, revision, vm}) => {
    const [files, setFiles] = React.useState(null);
    const [error, setError] = React.useState(null);
    const [readOnly, setReadOnly] = React.useState(false);
    const hasDraft = React.useRef(false);
    const modelPrefix = `dash://dropyscript/${revision}/`;

    React.useEffect(() => {
        const updateReadOnly = () => {
            const session = vm.dashCollaboration;
            setReadOnly(Boolean(session && !session.canEdit()));
        };

        updateReadOnly();
        vm.on('DASH_COLLABORATION_STATUS', updateReadOnly);
        return () => vm.removeListener('DASH_COLLABORATION_STATUS', updateReadOnly);
    }, [vm]);

    React.useEffect(() => {
        if (!active || hasDraft.current) return;

        let cancelled = false;
        setError(null);
        const siteURL = new URL(basePath || '/', window.location.href);
        const wasmURL = new URL('goboscript/', siteURL);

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
    }, [active, basePath, vm]);

    React.useEffect(() => () => {
        for (const model of monaco.editor.getModels()) {
            if (model.uri.toString().startsWith(modelPrefix)) model.dispose();
        }
    }, [modelPrefix]);

    if (error) return <p role="alert">{error}</p>;
    if (!files) return <p role="status">{'Loading...'}</p>;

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
    basePath: PropTypes.string,
    dark: PropTypes.bool.isRequired,
    editingTargetId: PropTypes.string,
    revision: PropTypes.number.isRequired,
    vm: PropTypes.object.isRequired
};

export default DropyscriptEditor;
