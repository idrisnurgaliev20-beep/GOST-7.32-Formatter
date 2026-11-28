import { STORAGE_KEYS, getGostSystemInstruction } from './config.js';
import { UniversalApiClient } from './api-client.js';
import { parseDocumentAst } from './parser.js';
import { renderInlineMathHtml } from './math-svg.js';
import { buildDocxBlob } from './docx-builder.js';
import { runVisionNormControl } from './norm-control.js';

const $ = (id) => document.getElementById(id);

let undoSnapshot = null;
let undoTimer = null;

function getProfile() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE) || '{}');
  } catch {
    return {};
  }
}

function saveProfile(profile) {
  localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE, JSON.stringify(profile));
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderPreview() {
  const source = $('docSource').value;
  localStorage.setItem(STORAGE_KEYS.DRAFT_TEXT, source);
  const ast = parseDocumentAst(source);
  const container = $('previewContainer');
  container.innerHTML = '';

  let currentSheet = document.createElement('div');
  currentSheet.className = 'a4-sheet';
  container.appendChild(currentSheet);

  for (const block of ast.blocks) {
    if (block.type === 'pagebreak') {
      currentSheet = document.createElement('div');
      currentSheet.className = 'a4-sheet';
      container.appendChild(currentSheet);
      continue;
    }
    if (block.type === 'orientation') {
      currentSheet = document.createElement('div');
      currentSheet.className = `a4-sheet ${block.value === 'landscape' ? 'landscape' : ''}`;
      container.appendChild(currentSheet);
      continue;
    }
    if (block.type === 'heading') {
      const h = document.createElement(`h${block.level}`);
      h.textContent = block.text;
      currentSheet.appendChild(h);
      continue;
    }
    if (block.type === 'formula') {
      const div = document.createElement('div');
      div.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin:8pt 0;';
      div.innerHTML = `<span style="flex:1;text-align:center;font-style:italic;">${escapeHtml(block.expr)}</span><span>${escapeHtml(block.number)}</span>`;
      currentSheet.appendChild(div);
      continue;
    }
    if (block.type === 'svg') {
      const wrap = document.createElement('div');
      wrap.innerHTML = block.content;
      currentSheet.appendChild(wrap);
      continue;
    }
    if (block.type === 'table') {
      const table = document.createElement('table');
      block.rows.forEach((row, idx) => {
        const tr = document.createElement('tr');
        row.forEach(cell => {
          const td = document.createElement(idx === 0 ? 'th' : 'td');
          td.innerHTML = renderInlineMathHtml(escapeHtml(cell));
          tr.appendChild(td);
        });
        table.appendChild(tr);
      });
      currentSheet.appendChild(table);
      continue;
    }
    if (block.type === 'code') {
      const pre = document.createElement('pre');
      pre.style.cssText = 'font-family:"Courier New",monospace;font-size:10pt;line-height:1.2;background:#f8fafc;border:1px solid #cbd5e1;padding:6pt;white-space:pre-wrap;';
      pre.textContent = block.content;
      currentSheet.appendChild(pre);
      continue;
    }
    const p = document.createElement('p');
    p.innerHTML = renderInlineMathHtml(escapeHtml(block.text));
    currentSheet.appendChild(p);
  }
}

function showUndoBanner(previousText) {
  undoSnapshot = previousText;
  const bar = $('undoBar');
  bar.classList.remove('hidden');
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    bar.classList.add('hidden');
    undoSnapshot = null;
  }, 15000);
}

export function initApp() {
  const savedDraft = localStorage.getItem(STORAGE_KEYS.DRAFT_TEXT);
  if (savedDraft) {
    $('docSource').value = savedDraft;
  }

  const prof = getProfile();
  $('apiProvider').value = prof.provider || 'anthropic';
  $('apiModel').value = prof.model || '';
  $('apiKey').value = prof.apiKey || '';
  $('apiEndpoint').value = prof.endpoint || '';
  $('systemPromptBox').value = getGostSystemInstruction();

  $('docSource').addEventListener('input', renderPreview);

  $('btnSaveApi').addEventListener('click', () => {
    saveProfile({
      provider: $('apiProvider').value,
      model: $('apiModel').value.trim(),
      apiKey: $('apiKey').value.trim(),
      endpoint: $('apiEndpoint').value.trim()
    });
    $('apiStatus').textContent = 'Настройки сохранены в локальное хранилище.';
  });

  $('btnPingApi').addEventListener('click', async () => {
    const current = {
      provider: $('apiProvider').value,
      model: $('apiModel').value.trim(),
      apiKey: $('apiKey').value.trim(),
      endpoint: $('apiEndpoint').value.trim()
    };
    saveProfile(current);
    $('apiStatus').textContent = 'Проверка соединения...';
    try {
      const res = await UniversalApiClient.ping(current);
      $('apiStatus').textContent = `Подключено (${res.ms} мс): ${res.reply}`;
    } catch (err) {
      $('apiStatus').textContent = `Ошибка: ${err.message}`;
    }
  });

  $('btnGenerate').addEventListener('click', async () => {
    const topic = $('aiTopic').value.trim();
    if (!topic) return;
    const appendMode = $('appendMode').checked;
    const prev = $('docSource').value;
    $('btnGenerate').disabled = true;
    $('btnGenerate').textContent = 'Генерация...';
    try {
      const userPrompt = appendMode
        ? `Продолжи существующий документ по теме "${topic}". Не повторяй уже написанные разделы, оформи строго по тегам ГОСТ:\n\n${prev.slice(-4000)}`
        : `Напиши структурированную работу по теме: "${topic}". Оформи строго по правилам ГОСТ 7.32-2017 с тегами.`;

      const generated = await UniversalApiClient.call(getProfile(), { userPrompt });
      showUndoBanner(prev);
      $('docSource').value = appendMode && prev.trim()
        ? `${prev.trim()}\n\n[PAGEBREAK]\n\n${generated}`
        : generated;
      renderPreview();
    } catch (err) {
      alert(`Ошибка генерации: ${err.message}`);
    } finally {
      $('btnGenerate').disabled = false;
      $('btnGenerate').textContent = 'Сгенерировать через ИИ';
    }
  });

  $('btnUndo').addEventListener('click', () => {
    if (undoSnapshot !== null) {
      $('docSource').value = undoSnapshot;
      undoSnapshot = null;
      $('undoBar').classList.add('hidden');
      renderPreview();
    }
  });

  $('btnExportDocx').addEventListener('click', () => {
    const ast = parseDocumentAst($('docSource').value);
    const blob = buildDocxBlob(ast);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gost_document.docx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  $('btnDownloadPrompt').addEventListener('click', () => {
    const blob = new Blob([getGostSystemInstruction()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gost_system_prompt.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('btnNormControl').addEventListener('click', async () => {
    $('normResult').textContent = 'Выполняется Vision-нормоконтроль (до 3 кадров)...';
    try {
      const sheets = document.querySelectorAll('#previewContainer .a4-sheet');
      const report = await runVisionNormControl(getProfile(), $('docSource').value, sheets, 3);
      $('normResult').textContent = report;
    } catch (err) {
      $('normResult').textContent = `Ошибка: ${err.message}`;
    }
  });

  renderPreview();
}
