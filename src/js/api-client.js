import { getGostSystemInstruction } from './config.js';

export class UniversalApiClient {
  static getDefaultEndpoint(provider) {
    if (provider === 'anthropic') return 'https://api.anthropic.com/v1/messages';
    if (provider === 'gemini') return 'https://generativelanguage.googleapis.com/v1beta/models';
    return 'https://api.openai.com/v1/chat/completions';
  }

  static async call(profile, { systemPrompt, userPrompt, attachments = [], maxTokens = 32768, temperature = 0.3 }) {
    if (!profile || !profile.apiKey || !profile.apiKey.trim()) {
      throw new Error('Не указан API-ключ в настройках подключения.');
    }

    const provider = profile.provider || 'openai';
    const model = (profile.model || '').trim();
    if (!model) {
      throw new Error('Не указано имя модели в настройках API.');
    }

    const sys = systemPrompt || getGostSystemInstruction();
    const apiKey = profile.apiKey.trim();

    if (provider === 'anthropic') {
      const endpoint = (profile.endpoint || '').trim() || this.getDefaultEndpoint('anthropic');
      const contentBlocks = [];
      for (const att of attachments) {
        if (att.mimeType === 'application/pdf') {
          contentBlocks.push({
            type: 'document',
            source: { type: 'base64', media_type: att.mimeType, data: att.base64 }
          });
        } else if (att.mimeType && att.mimeType.startsWith('image/')) {
          contentBlocks.push({
            type: 'image',
            source: { type: 'base64', media_type: att.mimeType, data: att.base64 }
          });
        }
      }
      contentBlocks.push({ type: 'text', text: userPrompt });

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature,
          system: sys,
          messages: [{ role: 'user', content: contentBlocks }]
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || `Anthropic HTTP ${res.status}`);
      }
      const textBlocks = (data?.content || []).filter(b => b.type === 'text').map(b => b.text);
      return textBlocks.join('\n').trim();
    }

    if (provider === 'gemini') {
      const base = (profile.endpoint || '').trim() || this.getDefaultEndpoint('gemini');
      const url = base.includes(':generateContent')
        ? `${base}?key=${encodeURIComponent(apiKey)}`
        : `${base.replace(/\/$/, '')}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const parts = [{ text: userPrompt }];
      for (const att of attachments) {
        if (att.base64 && att.mimeType) {
          parts.push({ inline_data: { mime_type: att.mimeType, data: att.base64 } });
        }
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{ role: 'user', parts }],
          generationConfig: { temperature, maxOutputTokens: maxTokens }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
      }
      return (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    }

    // OpenAI-compatible protocol
    const endpoint = (profile.endpoint || '').trim() || this.getDefaultEndpoint('openai');
    const userContent = attachments.length
      ? [
          { type: 'text', text: userPrompt },
          ...attachments
            .filter(a => a.mimeType && a.mimeType.startsWith('image/'))
            .map(a => ({ type: 'image_url', image_url: { url: `data:${a.mimeType};base64,${a.base64}` } }))
        ]
      : userPrompt;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: userContent }
        ]
      })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `OpenAI HTTP ${res.status}`);
    }
    return (data?.choices?.[0]?.message?.content || '').trim();
  }

  static async ping(profile) {
    const t0 = performance.now();
    const reply = await this.call(profile, {
      systemPrompt: 'Reply with OK only.',
      userPrompt: 'Ping',
      maxTokens: 16,
      temperature: 0
    });
    const ms = Math.round(performance.now() - t0);
    return { ok: true, ms, reply };
  }
}
