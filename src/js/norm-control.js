import { UniversalApiClient } from './api-client.js';

export async function runVisionNormControl(profile, sourceText, sheetElements, maxFrames = 3) {
  if (!profile || !profile.apiKey || !profile.apiKey.trim()) {
    throw new Error('Для визуального нормоконтроля (Vision) необходимо указать API-ключ в настройках.');
  }

  const attachments = [];
  const sheets = Array.from(sheetElements || []).slice(0, maxFrames);

  for (const sheet of sheets) {
    const svg = sheet.querySelector('svg');
    if (svg) {
      const svgData = new XMLSerializer().serializeToString(svg);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(img.width || 800, 1024);
      canvas.height = Math.round(canvas.width * ((img.height || 450) / (img.width || 800)));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const base64 = canvas.toDataURL('image/jpeg', 0.78).split(',')[1];
      attachments.push({ mimeType: 'image/jpeg', base64 });
    }
  }

  const prompt = `Проведи строгий визуальный и структурный нормоконтроль по ГОСТ 7.32-2017.
Проверь наличие Введения и Заключения, оформление заголовков, таблиц, формул и отсутствие наложения текста на прикреплённых схемах.
Верни краткий список замечаний и рекомендаций по исправлению.

Исходный текст документа:
${sourceText.slice(0, 12000)}`;

  return await UniversalApiClient.call(profile, {
    systemPrompt: 'Ты — эксперт нормоконтроля по ГОСТ 7.32-2017. Отвечай чётко, по пунктам, без воды.',
    userPrompt: prompt,
    attachments,
    maxTokens: 4096,
    temperature: 0.2
  });
}
