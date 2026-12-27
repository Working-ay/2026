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

const LIBRARY: Record<string, string> = {
  'org.bukkit': 'Bukkit Material Location World Sound Particle NamespacedKey GameMode ChatColor Chunk OfflinePlayer Server Color',
  'org.bukkit.block': 'Block BlockState BlockFace',
  'org.bukkit.boss': 'BossBar',
  'org.bukkit.command': 'Command CommandSender CommandExecutor TabCompleter ConsoleCommandSender',
  'org.bukkit.configuration': 'ConfigurationSection',
  'org.bukkit.configuration.file': 'FileConfiguration YamlConfiguration',
  'org.bukkit.enchantments': 'Enchantment',
  'org.bukkit.entity': 'Player Entity LivingEntity EntityType Projectile Item',
  'org.bukkit.event': 'EventHandler EventPriority Listener Event Cancellable HandlerList',
  'org.bukkit.event.block': 'BlockBreakEvent BlockPlaceEvent',
  'org.bukkit.event.entity': 'EntityDamageEvent EntityDamageByEntityEvent EntityDeathEvent PlayerDeathEvent CreatureSpawnEvent',
  'org.bukkit.event.inventory': 'InventoryClickEvent InventoryCloseEvent InventoryOpenEvent InventoryDragEvent',
  'org.bukkit.event.player': 'PlayerJoinEvent PlayerQuitEvent PlayerInteractEvent PlayerMoveEvent PlayerTeleportEvent PlayerRespawnEvent PlayerDropItemEvent PlayerCommandPreprocessEvent AsyncPlayerPreLoginEvent',
  'org.bukkit.inventory': 'Inventory InventoryHolder ItemStack ItemFlag PlayerInventory EquipmentSlot',
  'org.bukkit.inventory.meta': 'ItemMeta SkullMeta',
  'org.bukkit.persistence': 'PersistentDataContainer PersistentDataType',
  'org.bukkit.plugin': 'Plugin PluginManager',
  'org.bukkit.plugin.java': 'JavaPlugin',
  'org.bukkit.potion': 'PotionEffect PotionEffectType',
  'org.bukkit.scheduler': 'BukkitRunnable BukkitTask',
  'org.bukkit.scoreboard': 'Scoreboard Team Objective',
  'org.bukkit.util': 'Vector BoundingBox',
  'io.papermc.paper.event.player': 'AsyncChatEvent',
  'net.kyori.adventure.text': 'Component',
  'net.kyori.adventure.text.minimessage': 'MiniMessage',
  'net.kyori.adventure.text.format': 'NamedTextColor TextDecoration',
  'java.util': 'List ArrayList Map HashMap Set HashSet UUID Optional Collection Collections Arrays Random',
  'java.util.concurrent': 'ConcurrentHashMap CompletableFuture TimeUnit ThreadLocalRandom',
  'java.io': 'File IOException',
  'java.nio.file': 'Files Path',
};

const SNIPPETS: Record<'java' | 'kotlin', [string, string, string][]> = {
  java: [
    ['listener', 'Event handler method', '@EventHandler\npublic void on${1:Join}(${2:PlayerJoinEvent} event) {\n    $0\n}'],
    ['command', 'onCommand method', '@Override\npublic boolean onCommand(CommandSender sender, Command command, String label, String[] args) {\n    if (!(sender instanceof Player player)) {\n        return true;\n    }\n    $0\n    return true;\n}'],
    ['tasklater', 'Run once after a delay', 'Bukkit.getScheduler().runTaskLater(${1:plugin}, () -> {\n    $0\n}, ${2:20L});'],
    ['tasktimer', 'Run again and again', 'Bukkit.getScheduler().runTaskTimer(${1:plugin}, () -> {\n    $0\n}, ${2:0L}, ${3:20L});'],
    ['taskasync', 'Run off the main thread', 'Bukkit.getScheduler().runTaskAsynchronously(${1:plugin}, () -> {\n    $0\n});'],
    ['minimessage', 'Send a MiniMessage', '${1:player}.sendMessage(MiniMessage.miniMessage().deserialize("${2:<green>Hello}"));'],
    ['registerevents', 'Register a listener', 'getServer().getPluginManager().registerEvents(new ${1:MyListener}(), this);'],
    ['fori', 'Counting loop', 'for (int ${1:i} = 0; ${1:i} < ${2:10}; ${1:i}++) {\n    $0\n}'],
  ],
  kotlin: [
    ['listener', 'Event handler function', '@EventHandler\nfun on${1:Join}(event: ${2:PlayerJoinEvent}) {\n    $0\n}'],
    ['command', 'onCommand function', 'override fun onCommand(sender: CommandSender, command: Command, label: String, args: Array<out String>): Boolean {\n    val player = sender as? Player ?: return true\n    $0\n    return true\n}'],
    ['tasklater', 'Run once after a delay', 'Bukkit.getScheduler().runTaskLater(${1:plugin}, Runnable {\n    $0\n}, ${2:20L})'],
    ['tasktimer', 'Run again and again', 'Bukkit.getScheduler().runTaskTimer(${1:plugin}, Runnable {\n    $0\n}, ${2:0L}, ${3:20L})'],
    ['taskasync', 'Run off the main thread', 'Bukkit.getScheduler().runTaskAsynchronously(${1:plugin}, Runnable {\n    $0\n})'],
    ['minimessage', 'Send a MiniMessage', '${1:player}.sendMessage(MiniMessage.miniMessage().deserialize("${2:<green>Hello}"))'],
    ['registerevents', 'Register a listener', 'server.pluginManager.registerEvents(${1:MyListener}(), this)'],
  ],
};

let projectClasses: { name: string; pkg: string }[] = [];
const libraryClasses = Object.entries(LIBRARY).flatMap(([pkg, names]) => names.split(' ').map((name) => ({ name, pkg })));

const importEdit = (model: monaco.editor.ITextModel, pkg: string, name: string, semicolon: string): monaco.editor.ISingleEditOperation[] => {
  const lines = model.getLinesContent();
  const full = `${pkg}.${name}`;
  let packageLine = 0;
  let lastImport = 0;
  for (let i = 0; i < lines.length; i++) {
    const own = /^\s*package\s+([\w.]+)/.exec(lines[i]);
    if (own) {
      if (own[1] === pkg) return [];
      packageLine = i + 1;
    }
    const used = /^\s*import\s+(?!static)([\w.*]+)/.exec(lines[i]);
    if (used) {
      if (used[1] === full || used[1] === `${pkg}.*` || used[1].endsWith(`.${name}`)) return [];
      lastImport = i + 1;
    }
  }
  const line = lastImport || packageLine;
  const text = `import ${full}${semicolon}`;
  if (!line) return [{ range: new monaco.Range(1, 1, 1, 1), text: `${text}\n\n` }];
  const column = model.getLineMaxColumn(line);
  return [{ range: new monaco.Range(line, column, line, column), text: `${lastImport ? '\n' : '\n\n'}${text}` }];
};

for (const language of ['java', 'kotlin'] as const) {
  monaco.languages.registerCompletionItemProvider(language, {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const before = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
      if (/\.\s*$/.test(before) || /^\s*(import|package)\b/.test(before) || /\/\/|"[^"]*$/.test(before)) return { suggestions: [] };
      const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
      const classes = new Map([...libraryClasses, ...projectClasses].map((c) => [`${c.pkg}.${c.name}`, c]));
      return {
        suggestions: [
          ...SNIPPETS[language].map(([label, detail, insertText]) => ({
            label, detail, insertText, range, kind: monaco.languages.CompletionItemKind.Snippet, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, sortText: `1${label}`,
          })),
          ...[...classes.values()].map((c) => ({
            label: { label: c.name, description: c.pkg }, insertText: c.name, range, kind: monaco.languages.CompletionItemKind.Class, sortText: `0${c.name}`, additionalTextEdits: importEdit(model, c.pkg, c.name, language === 'java' ? ';' : ''),
          })),
        ],
      };
    },
  });

  monaco.languages.registerDocumentSymbolProvider(language, {
    provideDocumentSymbols(model) {
      const type = /^\s*(?:(?:public|private|protected|internal|static|final|abstract|sealed|open|data|inline|value)\s+)*(?:enum\s+class|annotation\s+class|class|interface|enum|record|object)\s+(\w+)/;
      const method = language === 'java' ? /^\s*(?:(?:public|private|protected|static|final|abstract|synchronized|default)\s+)*(?:<[^>]+>\s+)?(?!(?:return|new|else|throw|case)\b)[\w.<>,?[\]]+(?:\s+[\w.<>,?[\]]+)*\s+(\w+)\s*\([^;]*$/ : /^\s*(?:[\w@]+\s+)*fun\s+(?:<[^>]+>\s+)?(?:[\w.<>]+\.)?(\w+)\s*\(/;
      return model.getLinesContent().flatMap((text, i) => {
        const asType = type.exec(text);
        const name = (asType || method.exec(text))?.[1];
        if (!name || /^(if|for|while|switch|catch|when|synchronized)$/.test(name)) return [];
        const range = new monaco.Range(i + 1, 1, i + 1, text.length + 1);
        return [{ name, detail: '', kind: asType ? monaco.languages.SymbolKind.Class : monaco.languages.SymbolKind.Method, tags: [], range, selectionRange: range }];
      });
    },
  });
}

export interface EditorSettings { fontSize: number; wrap: boolean; minimap: boolean }
export interface Jump { path: string; line: number; column: number; key: number }

interface EditorProps {
  scope: string;
  path: string;
  value: string;
  open: string[];
  settings: EditorSettings;
  classes: { name: string; pkg: string }[];
  jump: Jump | null;
  onJumped: () => void;
  onChange: (path: string, value: string) => void;
  onSave: () => void;
  onCursor: (line: number, column: number, selected: number) => void;
  onOpenClass: (name: string) => void;
}

const Editor: React.FC<EditorProps> = ({ scope, path, value, open, settings, classes, jump, onJumped, onChange, onSave, onCursor, onOpenClass }) => {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const models = useRef(new Map<string, { model: monaco.editor.ITextModel; seen: string; view: monaco.editor.ICodeEditorViewState | null }>());
  const current = useRef('');
  const handlers = useRef({ onChange, onSave, onCursor, onOpenClass, onJumped });
  handlers.current = { onChange, onSave, onCursor, onOpenClass, onJumped };

  useEffect(() => {
    const instance = monaco.editor.create(host.current!, {
      model: null,
      theme: 'ayrix',
      automaticLayout: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      padding: { top: 12, bottom: 12 },
      fixedOverflowWidgets: true,
      detectIndentation: true,
      stickyScroll: { enabled: true },
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: 'active' },
      linkedEditing: true,
      wordBasedSuggestions: 'allDocuments',
      suggest: { preview: true, showStatusBar: true },
    });
    instance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => handlers.current.onSave());
    instance.addAction({
      id: 'ayrix.open-class',
      label: 'Open class under cursor',
      keybindings: [monaco.KeyCode.F12],
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 0,
      run: (e) => {
        const at = e.getPosition();
        const word = at && e.getModel()?.getWordAtPosition(at)?.word;
        if (word) handlers.current.onOpenClass(word);
      },
    });
    instance.onDidChangeCursorSelection(({ selection }) => {
      const selected = instance.getModel()?.getValueInRange(selection).length || 0;
      handlers.current.onCursor(selection.positionLineNumber, selection.positionColumn, selected);
    });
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

  useEffect(() => {
    editor.current!.updateOptions({ fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.6), wordWrap: settings.wrap ? 'on' : 'off', minimap: { enabled: settings.minimap } });
  }, [settings]);

  useEffect(() => { projectClasses = classes; }, [classes]);

  useEffect(() => {
    if (!jump || jump.path !== path) return;
    const at = { lineNumber: jump.line, column: jump.column };
    editor.current!.setPosition(at);
    editor.current!.revealPositionInCenter(at);
    editor.current!.focus();
    handlers.current.onJumped();
  }, [jump, path]);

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

export const DiffView: React.FC<{ path: string; before: string; after: string; fontSize: number }> = ({ path, before, after, fontSize }) => {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const original = monaco.editor.createModel(before, languageOf(path));
    const modified = monaco.editor.createModel(after, languageOf(path));
    const instance = monaco.editor.createDiffEditor(host.current!, {
      theme: 'ayrix', automaticLayout: true, readOnly: true, originalEditable: false, fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize, minimap: { enabled: false }, scrollBeyondLastLine: false, renderOverviewRuler: false, fixedOverflowWidgets: true, hideUnchangedRegions: { enabled: true },
    });
    instance.setModel({ original, modified });
    return () => {
      instance.dispose();
      original.dispose();
      modified.dispose();
    };
  }, [path, before, after, fontSize]);
  return <div ref={host} className="absolute inset-0" />;
};

export default Editor;