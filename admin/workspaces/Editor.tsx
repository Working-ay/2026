import React, { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor/esm/vs/editor/edcore.main';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import 'monaco-editor/esm/vs/language/json/monaco.contribution';
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution';
import 'monaco-editor/esm/vs/basic-languages/kotlin/kotlin.contribution';
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution';
import 'monaco-editor/esm/vs/basic-languages/ini/ini.contribution';
import 'monaco-editor/esm/vs/basic-languages/xml/xml.contribution';
import 'monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution';
import 'monaco-editor/esm/vs/basic-languages/shell/shell.contribution';
import 'monaco-editor/esm/vs/basic-languages/bat/bat.contribution';
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution';
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution';
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution';
import 'monaco-editor/esm/vs/basic-languages/html/html.contribution';
import 'monaco-editor/esm/vs/basic-languages/css/css.contribution';

self.MonacoEnvironment = {
  getWorker: (_: unknown, label: string) => (label === 'json' ? new JsonWorker() : new EditorWorker()),
};

const LANGUAGES: Record<string, string> = {
  java: 'java', kt: 'kotlin', kts: 'kotlin', gradle: 'java', yml: 'yaml', yaml: 'yaml', json: 'json', mcmeta: 'json', toml: 'ini', properties: 'ini', conf: 'ini', cfg: 'ini', ini: 'ini',
  xml: 'xml', md: 'markdown', sh: 'shell', bat: 'bat', sql: 'sql', js: 'javascript', ts: 'typescript', py: 'python', html: 'html', css: 'css',
};

monaco.editor.defineTheme('ayrix', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6b6b6b', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'c9a6ff' },
    { token: 'string', foreground: '9fd8a4' },
    { token: 'number', foreground: 'f0b983' },
    { token: 'type', foreground: '8fc7f0' },
    { token: 'annotation', foreground: 'e8c97a' },
  ],
  colors: {
    'editor.background': '#0b0b0b',
    'editor.foreground': '#dcdcdc',
    'editorLineNumber.foreground': '#444444',
    'editorLineNumber.activeForeground': '#a1a1a1',
    'editor.lineHighlightBackground': '#141414',
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#ffffff2b',
    'editorWidget.background': '#141414',
    'editorWidget.border': '#2a2a2a',
    'editorIndentGuide.background1': '#1c1c1c',
    'input.background': '#000000',
    'focusBorder': '#4a4a4a',
  },
});

const languageOf = (path: string) => LANGUAGES[path.split('.').pop()!.toLowerCase()] || 'plaintext';

interface EditorProps {
  scope: string;
  path: string;
  value: string;
  open: string[];
  onChange: (path: string, value: string) => void;
  onSave: () => void;
}

const Editor: React.FC<EditorProps> = ({ scope, path, value, open, onChange, onSave }) => {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const models = useRef(new Map<string, { model: monaco.editor.ITextModel; seen: string; view: monaco.editor.ICodeEditorViewState | null }>());
  const current = useRef('');
  const handlers = useRef({ onChange, onSave });
  handlers.current = { onChange, onSave };

  useEffect(() => {
    const instance = monaco.editor.create(host.current!, {
      model: null,
      theme: 'ayrix',
      automaticLayout: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontSize: 13,
      lineHeight: 21,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      padding: { top: 12, bottom: 12 },
      fixedOverflowWidgets: true,
      detectIndentation: true,
    });
    instance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => handlers.current.onSave());
    editor.current = instance;
    const all = models.current;
    return () => {
      instance.dispose();
      all.forEach((m) => m.model.dispose());
      all.clear();
      editor.current = null;
      current.current = '';
    };
  }, []);

  useEffect(() => {
    const instance = editor.current!;
    const all = models.current;
    let entry = all.get(path);
    if (!entry) {
      const uri = monaco.Uri.from({ scheme: 'panel', authority: scope.replace(/[^a-z0-9-]/gi, '-').toLowerCase(), path: `/${path.replace(/^\/+/, '')}` });
      monaco.editor.getModel(uri)?.dispose();
      const model = monaco.editor.createModel(value, languageOf(path), uri);
      const created = { model, seen: value, view: null };
      model.onDidChangeContent(() => {
        const next = model.getValue();
        if (next === created.seen) return;
        created.seen = next;
        handlers.current.onChange(path, next);
      });
      all.set(path, created);
      entry = created;
    } else if (entry.seen !== value) {
      entry.seen = value;
      entry.model.setValue(value);
    }
    if (current.current !== path) {
      const previous = all.get(current.current);
      if (previous) previous.view = instance.saveViewState();
      instance.setModel(entry.model);
      if (entry.view) instance.restoreViewState(entry.view);
      current.current = path;
      if (window.matchMedia('(pointer: fine)').matches) instance.focus();
    }
  }, [scope, path, value]);

  const openKey = open.join('\n');
  useEffect(() => {
    const keep = new Set(openKey.split('\n'));
    models.current.forEach((m, key) => {
      if (keep.has(key) || key === current.current) return;
      m.model.dispose();
      models.current.delete(key);
    });
  }, [openKey, path]);

  return <div ref={host} className="absolute inset-0" />;
};

export default Editor;
