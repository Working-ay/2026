declare module '*?worker' {
  const WorkerConstructor: { new (): Worker };
  export default WorkerConstructor;
}

declare module 'monaco-editor/esm/vs/editor/edcore.main' {
  export * from 'monaco-editor';
}

declare module 'monaco-editor/esm/vs/language/*';
declare module 'monaco-editor/esm/vs/basic-languages/*';

interface Window {
  MonacoEnvironment?: { getWorker: (id: unknown, label: string) => Worker };
}
