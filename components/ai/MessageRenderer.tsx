import React from 'react';

interface MessageRendererProps {
  content: string;
}

interface ParsedSegment {
  type: 'text' | 'bold' | 'bullet-list';
  content: string;
  items?: string[];
}

function parseInline(text: string): React.ReactNode[] {
  // Split on **bold** markers
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

export default function MessageRenderer({ content }: MessageRendererProps) {
  // Split content into lines for processing
  const lines = content.split('\n');
  const segments: ParsedSegment[] = [];
  let currentBullets: string[] = [];
  let currentText: string[] = [];

  const flushText = () => {
    if (currentText.length > 0) {
      segments.push({ type: 'text', content: currentText.join('\n') });
      currentText = [];
    }
  };

  const flushBullets = () => {
    if (currentBullets.length > 0) {
      segments.push({ type: 'bullet-list', content: '', items: [...currentBullets] });
      currentBullets = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const bulletMatch = trimmed.match(/^[-•]\s+(.+)$/);

    if (bulletMatch) {
      flushText();
      currentBullets.push(bulletMatch[1]);
    } else {
      flushBullets();
      currentText.push(line);
    }
  }

  flushText();
  flushBullets();

  return (
    <div className="space-y-2 leading-relaxed">
      {segments.map((segment, segIdx) => {
        if (segment.type === 'bullet-list' && segment.items) {
          return (
            <ul key={segIdx} className="space-y-1 pl-2">
              {segment.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex gap-2 text-sm text-slate-200">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
                  <span>{parseInline(item)}</span>
                </li>
              ))}
            </ul>
          );
        }

        // Text segment — split on blank lines for paragraphs
        const paragraphs = segment.content.split(/\n\n+/);
        return (
          <React.Fragment key={segIdx}>
            {paragraphs.map((para, paraIdx) => {
              const trimmedPara = para.trim();
              if (!trimmedPara) return null;

              // Single line or multi-line paragraph
              const paraLines = trimmedPara.split('\n');
              return (
                <p key={paraIdx} className="text-sm text-slate-200">
                  {paraLines.map((l, li) => (
                    <React.Fragment key={li}>
                      {parseInline(l)}
                      {li < paraLines.length - 1 && <br />}
                    </React.Fragment>
                  ))}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}
