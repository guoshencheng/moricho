'use client';

import MarkdownIt from 'markdown-it';
import { useEffect, useState } from 'react';

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
});

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export default function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const [html, setHtml] = useState('');

  useEffect(() => {
    const rendered = md.render(content);
    setHtml(rendered);
  }, [content]);

  return (
    <div
      className={`${className} markdown-content`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

