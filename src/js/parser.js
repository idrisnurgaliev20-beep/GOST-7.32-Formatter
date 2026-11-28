import { normalizeSvgMarkup } from './math-svg.js';

export function parseDocumentAst(sourceText) {
  const lines = (sourceText || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  const footnotes = {};
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Определение сноски [^1]: текст
    const fnDef = trimmed.match(/^\[\^([^\]]+)\]:\s*(.+)$/);
    if (fnDef) {
      footnotes[fnDef[1]] = fnDef[2];
      i++;
      continue;
    }

    // Управление страницами
    if (trimmed === '[PAGEBREAK]') {
      blocks.push({ type: 'pagebreak' });
      i++;
      continue;
    }
    if (trimmed === '[LANDSCAPE]') {
      blocks.push({ type: 'orientation', value: 'landscape' });
      i++;
      continue;
    }
    if (trimmed === '[PORTRAIT]') {
      blocks.push({ type: 'orientation', value: 'portrait' });
      i++;
      continue;
    }

    // Блок SVG
    if (trimmed.startsWith('[SVG]')) {
      const svgLines = [];
      let first = trimmed.slice(5);
      if (first.includes('[/SVG]')) {
        svgLines.push(first.split('[/SVG]')[0]);
        i++;
      } else {
        if (first) svgLines.push(first);
        i++;
        while (i < lines.length && !lines[i].includes('[/SVG]')) {
          svgLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          svgLines.push(lines[i].split('[/SVG]')[0]);
          i++;
        }
      }
      blocks.push({ type: 'svg', content: normalizeSvgMarkup(svgLines.join('\n')) });
      continue;
    }

    // Блочная формула [FORMULA:expr|num]
    const formulaMatch = trimmed.match(/^\[FORMULA:([^|\]]+)(?:\|([^\]]*))?\]$/);
    if (formulaMatch) {
      blocks.push({
        type: 'formula',
        expr: formulaMatch[1].trim(),
        number: (formulaMatch[2] || '').trim()
      });
      i++;
      continue;
    }

    // Блок кода ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    // Заголовки
    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'heading', level: 3, text: trimmed.slice(4).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'heading', level: 2, text: trimmed.slice(3).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'heading', level: 1, text: trimmed.slice(2).trim() });
      i++;
      continue;
    }

    // Таблицы Markdown с экранированием \|
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableRows = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        const rowRaw = lines[i].trim().slice(1, -1);
        const cells = rowRaw
          .replace(/\\\|/g, '__ESCAPED_PIPE__')
          .split('|')
          .map(c => c.replace(/__ESCAPED_PIPE__/g, '|').trim());
        const isSeparator = cells.every(c => /^:?-{3,}:?$/.test(c));
        if (!isSeparator) {
          tableRows.push(cells);
        }
        i++;
      }
      if (tableRows.length > 0) {
        blocks.push({ type: 'table', rows: tableRows });
      }
      continue;
    }

    // Цитаты
    if (trimmed.startsWith('> ')) {
      blocks.push({ type: 'quote', text: trimmed.slice(2).trim() });
      i++;
      continue;
    }

    // Обычный абзац
    blocks.push({ type: 'paragraph', text: trimmed });
    i++;
  }

  return { blocks, footnotes };
}
