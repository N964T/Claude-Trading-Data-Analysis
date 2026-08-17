/**
 * Renders a small, safe markdown-lite subset (##, -, **bold**, paragraphs) as
 * React elements — no dangerouslySetInnerHTML, since this text comes from an
 * LLM report and shouldn't be trusted as raw HTML.
 */
function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>;
  });
}

export default function LiteMarkdown({ text }) {
  if (!text) return null;
  const lines = text.split("\n");
  const blocks = [];
  let currentList = null;
  let paragraphBuf = [];

  function flushParagraph(keyBase) {
    if (paragraphBuf.length) {
      blocks.push(
        <p key={`p-${keyBase}`} style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
          {renderInline(paragraphBuf.join(" "), `p-${keyBase}`)}
        </p>
      );
      paragraphBuf = [];
    }
  }

  function flushList(keyBase) {
    if (currentList) {
      blocks.push(
        <ul key={`ul-${keyBase}`} style={{ margin: "0 0 12px", paddingLeft: 20 }}>
          {currentList.map((item, i) => (
            <li key={i} style={{ marginBottom: 4, lineHeight: 1.55 }}>
              {renderInline(item, `li-${keyBase}-${i}`)}
            </li>
          ))}
        </ul>
      );
      currentList = null;
    }
  }

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (line.startsWith("## ")) {
      flushParagraph(idx);
      flushList(idx);
      blocks.push(
        <h3 key={`h-${idx}`} style={{ margin: "22px 0 8px", fontSize: 15 }}>
          {line.slice(3)}
        </h3>
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      flushParagraph(idx);
      currentList = currentList || [];
      currentList.push(line.slice(2));
    } else if (line === "") {
      flushParagraph(idx);
      flushList(idx);
    } else {
      flushList(idx);
      paragraphBuf.push(line);
    }
  });
  flushParagraph("end");
  flushList("end");

  return <div>{blocks}</div>;
}
