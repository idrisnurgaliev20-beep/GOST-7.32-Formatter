export function normalizeSvgMarkup(rawSvg) {
  let svg = rawSvg.trim();
  if (!svg.includes('xmlns=')) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  // Гарантируем читаемый шрифт ГОСТ и контрастность для WebView / DOCX
  svg = svg.replace(/<text\b([^>]*)>/gi, (match, attrs) => {
    let next = attrs;
    if (!/font-family=/i.test(next)) {
      next += ' font-family="Times New Roman, serif"';
    }
    if (!/fill=/i.test(next)) {
      next += ' fill="#000000"';
    }
    return `<text${next}>`;
  });
  return svg;
}

export function renderInlineMathHtml(text) {
  return text.replace(/\$([^$]+)\$/g, (_, expr) => {
    const formatted = expr
      .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
      .replace(/\^([A-Za-z0-9+-]+)/g, '<sup>$1</sup>')
      .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
      .replace(/_([A-Za-z0-9+-]+)/g, '<sub>$1</sub>')
      .replace(/\\cdot/g, '·')
      .replace(/\\times/g, '×')
      .replace(/\\pm/g, '±')
      .replace(/\\le/g, '≤')
      .replace(/\\ge/g, '≥')
      .replace(/\\neq/g, '≠')
      .replace(/\\approx/g, '≈');
    return `<span class="math-inline" style="font-style:italic;">${formatted}</span>`;
  });
}

export function latexToOmml(latex) {
  // Базовый конвертер выражений в Office Math Markup Language (OMML)
  const clean = latex
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\pm/g, '±')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\approx/g, '≈')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:r><m:t>${clean}</m:t></m:r></m:oMath>`;
}
