import React from "react";

function normalizeAssistantText(raw) {
  if (!raw) return "";
  let text = String(raw);
  // Desescapar saltos de línea o comillas escapadas fuera de bloques de código si vinieran serializados
  const segments = text.split(/(```[\s\S]*?```)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg;
      let cleaned = seg
        .replace(/\\n/g, "\n")
        .replace(/\\"/g, '"')
        .replace(/""([^"\n]{1,120})""/g, '"$1"');
      if (cleaned.startsWith('""') && cleaned.endsWith('""') && cleaned.length > 4) {
        cleaned = cleaned.slice(2, -2);
      }
      return cleaned;
    })
    .join("");
}

function renderInline(text, keyPrefix) {
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\n]+?\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let i = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code key={key} className="chat-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="chat-link"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

function renderTextBlock(blockText, blockKey) {
  const lines = blockText.split("\n");
  const elements = [];
  let listItems = [];
  let listType = null;

  const flushList = (keySuffix) => {
    if (listItems.length === 0) return;
    const Tag = listType === "ol" ? "ol" : "ul";
    elements.push(
      <Tag key={`${blockKey}-list-${keySuffix}`} className="chat-md-list">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item, `${blockKey}-li-${keySuffix}-${idx}`)}</li>
        ))}
      </Tag>
    );
    listItems = [];
    listType = null;
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(idx);
      return;
    }

    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (listType && listType !== "ul") flushList(idx);
      listType = "ul";
      listItems.push(ulMatch[1]);
      return;
    }

    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      if (listType && listType !== "ol") flushList(idx);
      listType = "ol";
      listItems.push(olMatch[1]);
      return;
    }

    flushList(idx);

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      elements.push(
        <div key={`${blockKey}-h-${idx}`} className="chat-md-heading">
          {renderInline(headingMatch[2], `${blockKey}-hi-${idx}`)}
        </div>
      );
      return;
    }

    elements.push(
      <p key={`${blockKey}-p-${idx}`} className="chat-md-p">
        {renderInline(line, `${blockKey}-pi-${idx}`)}
      </p>
    );
  });

  flushList("end");
  return elements;
}

export default function ChatMarkdown({ content }) {
  const normalized = normalizeAssistantText(content);
  const segments = normalized.split(/(```[\s\S]*?```)/g);

  return (
    <div className="chat-markdown">
      {segments.map((seg, idx) => {
        if (seg.startsWith("```") && seg.endsWith("```")) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          let lang = "";
          let code = inner;
          if (firstNewline !== -1) {
            const possibleLang = inner.slice(0, firstNewline).trim();
            if (/^[a-zA-Z0-9_+-]{1,20}$/.test(possibleLang)) {
              lang = possibleLang;
              code = inner.slice(firstNewline + 1);
            } else {
              code = inner.replace(/^\n/, "");
            }
          }
          return (
            <div key={`code-${idx}`} className="chat-code-block">
              {lang && <div className="chat-code-lang">{lang}</div>}
              <pre>
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        return <React.Fragment key={`txt-${idx}`}>{renderTextBlock(seg, `b-${idx}`)}</React.Fragment>;
      })}
    </div>
  );
}
