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

const WARNING_DIAGNOSTIC_KINDS = new Set([
    'FollowedByUnreachableCode',
    'UnrecognizedKey',
    'UnusedVariable',
    'UnusedList',
    'UnusedStruct',
    'UnusedProc',
    'UnusedFunc',
    'UnusedArg',
    'UnusedStructField'
]);

const getDiagnosticKind = diagnostic => {
    const kind = diagnostic.kind;
    if (typeof kind === 'string') return kind;
    if (kind && typeof kind === 'object') return Object.keys(kind)[0];
    return '';
};

const translatePosition = (unit, position) => {
    for (const include of unit.includes) {
        if (include.unit_range.start > position) continue;
        if (include.unit_range.end < position) continue;
        return [include.source_range.start + position - include.unit_range.start, include];
    }
    throw new Error(`Invalid position ${position} in ${unit.path}`);
};

const convertPosition = (files, include, position) => {
    const path = include.path.slice('project/'.length);
    const text = files[path];
    if (typeof text !== 'string') {
        throw new Error(`Source unavailable for ${path}`);
    }

    let offset = 0;
    let lineNumber = 0;
    for (const line of text.split('\n')) {
        if (offset + line.length >= position) {
            return [lineNumber + 1, position - offset + 1];
        }
        offset += line.length + 1;
        lineNumber++;
    }
    return [0, 0];
};

const createDiagnosticMarkers = (goboscript, artifact, files) => {
    const markers = [];
    let hasErrors = false;

    const addDiagnostics = (diagnostics, sprite) => {
        for (const diagnostic of diagnostics.diagnostics) {
            const kind = getDiagnosticKind(diagnostic);
            const isWarning = WARNING_DIAGNOSTIC_KINDS.has(kind);
            if (!isWarning) hasErrors = true;

            const [start, startInclude] = translatePosition(
                diagnostics.translation_unit,
                diagnostic.span.start
            );
            const [end, endInclude] = translatePosition(
                diagnostics.translation_unit,
                diagnostic.span.end
            );
            const [startLineNumber, startColumn] = convertPosition(files, startInclude, start);
            const [endLineNumber, endColumn] = convertPosition(files, endInclude, end);
            const path = startInclude.path.slice('project/'.length);

            markers.push({
                path,
                marker: {
                    severity: isWarning ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Error,
                    message: goboscript.diagnostic_to_string(diagnostic, sprite),
                    startLineNumber,
                    startColumn,
                    endLineNumber,
                    endColumn
                }
            });
        }
    };

    const {project, stage_diagnostics: stageDiagnostics, sprites_diagnostics: spriteDiagnostics} = artifact;
    addDiagnostics(stageDiagnostics, project.stage);
    for (const [name, diagnostics] of spriteDiagnostics.entries()) {
        addDiagnostics(diagnostics, project.sprites.get(name));
    }

    return {markers, hasErrors};
};

const setDiagnosticMarkers = (modelPrefix, markers) => {
    const grouped = new Map();
    for (const {path, marker} of markers) {
        const group = grouped.get(path) || [];
        group.push(marker);
        grouped.set(path, group);
    }

    for (const [path, fileMarkers] of grouped) {
        const uri = monaco.Uri.parse(modelPrefix + encodeURIComponent(path));
        const model = monaco.editor.getModel(uri);
        if (model) monaco.editor.setModelMarkers(model, 'goboscript', fileMarkers);
    }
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
    const filesRef = React.useRef(null);
    const compileRequest = React.useRef(0);
    const compileTimer = React.useRef(null);
    const applyChain = React.useRef(Promise.resolve());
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
        monaco.editor.removeAllMarkers('goboscript');

        vm.decompileGoboscript(wasmURL)
            .then(projectFiles => {
                if (!cancelled && !hasDraft.current) {
                    filesRef.current = projectFiles;
                    setFiles(projectFiles);
                }
            })
            .catch(reason => {
                if (!cancelled && !hasDraft.current) setError(reason.message || String(reason));
            });

        return () => {
            cancelled = true;
        };
    }, [active, vm]);

    useEffect(() => {
        if (!active) return;

        let cancelled = false;
        let decompileRequest = 0;
        const handleProjectChanged = () => {
            if (vm.isApplyingGoboscriptProject) return;

            const request = ++decompileRequest;
            setError(null);
            setFiles(null);
            monaco.editor.removeAllMarkers('goboscript');

            vm.decompileGoboscript(wasmURL)
                .then(projectFiles => {
                    if (!cancelled && request === decompileRequest) {
                        filesRef.current = projectFiles;
                        setFiles(projectFiles);
                    }
                })
                .catch(reason => {
                    if (!cancelled && request === decompileRequest) {
                        setError(reason.message || String(reason));
                    }
                });
        };

        vm.on('PROJECT_CHANGED', handleProjectChanged);
        return () => {
            cancelled = true;
            vm.removeListener('PROJECT_CHANGED', handleProjectChanged);
        };
    }, [active, vm]);

    useEffect(() => () => {
        compileRequest.current++;
        clearTimeout(compileTimer.current);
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
                setError(null);
                monaco.editor.removeAllMarkers('goboscript');

                const nextFiles = {...filesRef.current, [filePath]: value};
                filesRef.current = nextFiles;
                setFiles(nextFiles);

                const request = ++compileRequest.current;
                clearTimeout(compileTimer.current);
                compileTimer.current = setTimeout(async () => {
                    try {
                        const data = await vm.compileGoboscript(wasmURL, nextFiles);
                        if (request !== compileRequest.current) return;

                        const {goboscript} = await vm.getGoboscriptTools(wasmURL);
                        if (request !== compileRequest.current) return;

                        const {markers, hasErrors} = createDiagnosticMarkers(
                            goboscript,
                            data.artifact,
                            nextFiles
                        );
                        setDiagnosticMarkers(modelPrefix, markers);
                        if (hasErrors) return;

                        const applyProject = applyChain.current
                            .catch(() => {})
                            .then(async () => {
                                if (request !== compileRequest.current) return;

                                // eslint-disable-next-line require-atomic-updates
                                vm.isApplyingGoboscriptProject = true;
                                try {
                                    await vm.loadProject(data.sb3, {preserveRuntime: true});
                                } finally {
                                    // eslint-disable-next-line require-atomic-updates
                                    vm.isApplyingGoboscriptProject = false;
                                }

                                if (request === compileRequest.current) {
                                    hasDraft.current = false;
                                }
                            });
                        applyChain.current = applyProject;
                        await applyProject;
                    } catch (reason) {
                        if (request === compileRequest.current) {
                            setError(reason.message || String(reason));
                        }
                    }
                }, 250);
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
