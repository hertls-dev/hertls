interface CodePreviewProps {
  title?: string;
  value: unknown;
}

export function CodePreview({ title, value }: CodePreviewProps) {
  return (
    <div className="code-preview">
      {title ? <div className="code-preview__title">{title}</div> : null}
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}
