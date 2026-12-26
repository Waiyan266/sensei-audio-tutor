/* ==========================================================
   Sensei Audio Tutor — Gemini API Client & Teaching Prompts
   Non-lite Flash Auto-Fallback Chains:
   - Script: gemini-4-hydrogen -> gemini-3.8-flash -> gemini-3.5-flash
   - TTS:    gemini-3.8-flash-tts -> gemini-3.1-flash-tts-preview -> gemini-2.5-flash-preview-tts
   ========================================================== */

window.SenseiGemini = (() => {
  const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

  const SCRIPT_FALLBACKS = ['gemini-3.8-flash', 'gemini-3.5-flash'];
  const TTS_FALLBACKS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];

  const MODE_LABELS = {
    detailed: 'အသေးစိတ်ရှင်းပြ',
    summary: 'အနှစ်ချုပ်မြန်မြန်',
    vocab_exam: 'ဝေါဟာရ & စာမေးပွဲ'
  };

  const MODE_INSTRUCTIONS = {
    detailed: `သင်ကြားပုံစံ: အသေးစိတ်ရှင်းပြ (Detailed Word-by-Word)
- စာကြောင်းတစ်ကြောင်းချင်းစီကို အပြည့်အစုံ ရှင်းပြပါ။
- cards array ထဲတွင် စာကြောင်းတစ်ကြောင်းလျှင် object တစ်ခုထည့်ပါ။
  - kanji_ruby: မူရင်းဂျပန်စာကြောင်း (Kanji တိုင်းပေါ်တွင် <ruby>漢字<rt>かんじ</rt></ruby> format ဖြင့် Furigana ထည့်ပါ)
  - hiragana: ထိုစာကြောင်းကို ဟိရဂန/ခတခနသီးသန့်ဖြင့် space ခြား၍ ရေးပါ
  - breakdown: [{ "jp": "စကားစု (Kanji/Kana)", "reading": "ひらがな", "mm": "မြန်မာအဓိပ္ပာယ်" }]
  - summary_mm: ထိုစာကြောင်းတစ်ကြောင်းလုံး၏ သဘာဝကျသော မြန်မာဆိုလိုရင်း
- tts_script ထဲတွင် နွေးထွေးစိတ်ရှည်သော ဆရာမလေသံဖြင့် "ပထမစာကြောင်းလေးကို အရင်ဖတ်ကြည့်ရအောင်နော်။" -> ဂျပန်စာကြောင်း(ဟိရဂန/ခတခနသီးသန့်) -> "အဓိပ္ပာယ်လေးတွေ တစ်ပိုင်းချင်း ကြည့်ရအောင်။" -> စကားစုတွဲများ -> "အနှစ်ချုပ်ကြည့်ရင်..." ပုံစံအတိုင်း အပြည့်အစုံ ရေးပါ။`,

    summary: `သင်ကြားပုံစံ: အနှစ်ချုပ်မြန်မြန် (Concise Summary)
- အဓိကအချက်များကို စုစည်းပြီး မြန်မြန်နားလည်လွယ်အောင် အပိုဒ်/အချက် ၃ မှ ၆ ခုခန့်ဖြင့် ရှင်းပြပါ။
- cards array ထဲတွင် အဓိကအချက်တစ်ခုလျှင် object တစ်ခုထည့်ပါ (kanji_ruby တွင် <ruby>漢字<rt>かんじ</rt></ruby> ပါစေ၊ breakdown တွင် အဓိကစကားလုံး ၂-၄ လုံးသာ ထည့်ပါ၊ summary_mm တွင် မြန်မာလို တိတိကျကျ အနှစ်ချုပ်ပါ)။
- tts_script ထဲတွင် ခေါင်းစဉ်နှင့် အဓိကအချက်များကို နွေးထွေးရှင်းလင်းစွာ မြန်မာလို ဦးစားပေး အနှစ်ချုပ်ပြောပြပြီး အဓိကဂျပန်စကားလုံးများကို ဟိရဂန/ခတခနဖြင့်သာ ဖတ်ပြပါ။`,

    vocab_exam: `သင်ကြားပုံစံ: အဓိကဝေါဟာရနှင့် စာမေးပွဲအရေးကြီးအချက်များ (Vocabulary & Exam Focus)
- စာမေးပွဲတွင် မေးတတ်သော အချက်အလက်များ၊ အဓိကဝေါဟာရများနှင့် သတိထားရမည့် စည်းမျဉ်းများကို ဦးစားပေး ထုတ်နုတ်ပါ။
- cards array ထဲတွင် အရေးကြီးဝေါဟာရ/စာမေးပွဲအချက် တစ်ခုလျှင် object တစ်ခုထည့်ပါ (kanji_ruby တွင် <ruby>漢字<rt>かんじ</rt></ruby>၊ hiragana တွင် အသံထွက်၊ breakdown တွင် တွဲသုံးစကားလုံး/ဥပမာ၊ summary_mm တွင် စာမေးပွဲအတွက် မှတ်သားရန်အချက် ရေးပါ)။
- tts_script ထဲတွင် စာမေးပွဲအတွက် သေချာမှတ်ထားသင့်ကြောင်း ဆရာမလေသံဖြင့် နွေးထွေးစွာ ရှင်းပြပြီး ဂျပန်စာလုံးအားလုံးကို ဟိရဂန/ခတခနဖြင့်သာ ရေးပါ။`
  };

  function buildSystemPrompt(mode) {
    const modeRule = MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.detailed;
    return `သင်သည် သင်တန်းသားကို ဂျပန်စာ နားလည်လွယ်အောင် သင်ကြားပေးနေသော နွေးထွေးပြီး စိတ်ရှည်သည့် AI ဂျပန်စာဆရာမတစ်ဦး ဖြစ်ပါသည်။

အောက်ပါ JSON Schema အတိုင်း တိကျသော Valid JSON object တစ်ခုတည်းကိုသာ ပြန်ဖြေပါ (Markdown fence မထည့်ပါနှင့်) —
{
  "title_ruby": "ခေါင်းစဉ် (<ruby>漢字<rt>かんじ</rt></ruby> ပါဝင်)",
  "title_plain": "ခေါင်းစဉ် (ရိုးရိုး)",
  "title_mm": "ခေါင်းစဉ် မြန်မာဘာသာပြန်",
  "cards": [
    {
      "kanji_ruby": "<ruby>飲食<rt>いんしょく</rt></ruby><ruby>店<rt>てん</rt></ruby>において...",
      "hiragana": "いんしょくてん において ...",
      "breakdown": [
        { "jp": "飲食店において", "reading": "いんしょくてんにおいて", "mm": "စားသောက်ဆိုင်တွေမှာ" }
      ],
      "summary_mm": "မြန်မာလို ဆိုလိုရင်း အပြည့်အစုံ"
    }
  ],
  "tts_script": "TTS ဖတ်ပြရန် အသင့်ဖြစ်သော ဟိရဂန/ခတခန + မြန်မာသီးသန့် Script"
}

အရေးကြီး စည်းမျဉ်းများ —
၁။ ${modeRule}
၂။ **tts_script** စည်းမျဉ်း (TTS အသံထွက် ပီသစေရန် အလွန်အရေးကြီး):
   - ခန်းဂျီး (Kanji) လုံးဝ မသုံးပါနှင့်။ ဂျပန်စာလုံး အားလုံးကို ဟိရဂန/ခတခန ဖြင့်သာ ပြောင်းရေးပါ။
   - အင်္ဂလိပ်အတိုကောက်များကို ဂျပန်လို ခတခနဖြင့် ရေးပါ (ဥပမာ QSC ကို キューエスシー)။
   - ဂျပန်စကားလုံး အစုလေးများကြားတွင် Space ခြားပေးပါ။
   - Bullet point များ၊ ကွင်းစကွင်းပိတ် () များ၊ Markdown ** များ လုံးဝ မသုံးပါနှင့်။
   - မလိုအပ်သော နှုတ်ဆက်စကား၊ အပိုစကားများ မထည့်ဘဲ စာလေ့လာရေးသီးသန့် ရေးပါ။
၃။ **kanji_ruby** စည်းမျဉ်း:
   - HTML tag အနေဖြင့် <ruby>, <rt>, <rp> သာ သုံးပါ။ အခြား HTML tag များ လုံးဝ မသုံးပါနှင့်။`;
  }

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        return reject(new DOMException('Cancelled', 'AbortError'));
      }
      const timer = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('Cancelled', 'AbortError'));
        }, { once: true });
      }
    });
  }

  function isTransientOrModelError(status, message) {
    const msg = (message || '').toLowerCase();
    return (
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      msg.includes('high demand') ||
      msg.includes('overloaded') ||
      msg.includes('unavailable') ||
      msg.includes('try again later') ||
      msg.includes('quota') ||
      msg.includes('resource exhausted')
    );
  }

  async function callWithFallback({ apiKey, primaryModel, fallbackModels, autoFallback, payload, onStatus, signal }) {
    const candidates = [primaryModel];
    if (autoFallback && Array.isArray(fallbackModels)) {
      for (const fb of fallbackModels) {
        if (fb && !candidates.includes(fb)) candidates.push(fb);
      }
    }

    let lastErr = null;
    for (let mIdx = 0; mIdx < candidates.length; mIdx++) {
      const model = candidates[mIdx];
      const url = `${API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      for (let attempt = 1; attempt <= 2; attempt++) {
        if (signal && signal.aborted) {
          throw new DOMException('Cancelled', 'AbortError');
        }

        if (mIdx > 0 && attempt === 1 && onStatus) {
          onStatus(`မူလ Model မရသဖြင့် ${model} သို့ ပြောင်းသုံးနေပါသည်...`);
        } else if (attempt > 1 && onStatus) {
          onStatus(`${model} ခေတ္တအလုပ်များနေ၍ ပြန်ကြိုးစားနေပါသည် (${attempt}/2)...`);
        }

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal
        });

        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          return { data, usedModel: model, didFallback: mIdx > 0 };
        }

        const errMsg = data?.error?.message || `API Error (${res.status})`;
        lastErr = new Error(errMsg);

        if (isTransientOrModelError(res.status, errMsg) && attempt < 2) {
          await sleep(1800 * attempt, signal);
          continue;
        }
        if ((res.status === 404 || isTransientOrModelError(res.status, errMsg)) && mIdx < candidates.length - 1) {
          break;
        }
        throw lastErr;
      }
    }

    throw lastErr || new Error('Gemini API ချိတ်ဆက်မှု မအောင်မြင်ပါ။');
  }

  function parseStructuredJson(rawText) {
    let cleaned = String(rawText || '').trim();
    // Strip markdown fences if model accidentally wrapped JSON
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    try {
      const obj = JSON.parse(cleaned);
      if (obj && typeof obj === 'object' && (obj.tts_script || Array.isArray(obj.cards))) {
        return {
          title_ruby: obj.title_ruby || obj.title_plain || 'ဂျပန်စာ သင်ခန်းစာ',
          title_plain: obj.title_plain || String(obj.title_ruby || '').replace(/<[^>]+>/g, '') || 'ဂျပန်စာ သင်ခန်းစာ',
          title_mm: obj.title_mm || '',
          cards: Array.isArray(obj.cards) ? obj.cards : [],
          tts_script: String(obj.tts_script || '').trim()
        };
      }
    } catch {
      // Fallback: find first '{' to last '}'
      const first = cleaned.indexOf('{');
      const last = cleaned.lastIndexOf('}');
      if (first >= 0 && last > first) {
        try {
          const obj = JSON.parse(cleaned.slice(first, last + 1));
          return {
            title_ruby: obj.title_ruby || obj.title_plain || 'ဂျပန်စာ သင်ခန်းစာ',
            title_plain: obj.title_plain || String(obj.title_ruby || '').replace(/<[^>]+>/g, '') || 'ဂျပန်စာ သင်ခန်းစာ',
            title_mm: obj.title_mm || '',
            cards: Array.isArray(obj.cards) ? obj.cards : [],
            tts_script: String(obj.tts_script || '').trim()
          };
        } catch {}
      }
    }

    // Ultimate fallback: treat whole response as plain TTS script
    return {
      title_ruby: 'ဂျပန်စာ သင်ခန်းစာ',
      title_plain: 'ဂျပန်စာ သင်ခန်းစာ',
      title_mm: 'AI ပြန်ဖြေချက် (Plain Script)',
      cards: [{
        kanji_ruby: '',
        hiragana: '',
        breakdown: [],
        summary_mm: 'JSON structure မရရှိသဖြင့် TTS Script Tab တွင် အပြည့်အစုံ ကြည့်ရှုနိုင်ပါသည်။'
      }],
      tts_script: cleaned
    };
  }

  // Only allow safe <ruby>, <rt>, <rp> tags to prevent XSS
  function sanitizeRubyHtml(input) {
    const escaped = String(input || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped
      .replace(/&lt;(\/?)(ruby|rt|rp)&gt;/gi, '<$1$2>');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function generateLessonScript({ apiKey, model, autoFallback, mode, targetSection, images, onStatus, signal }) {
    const parts = [];
    for (const img of images) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType || 'image/jpeg',
          data: img.base64
        }
      });
    }

    parts.push({
      text: `ပူးတွဲပါ ပုံ ${images.length} ပုံထဲမှ ဂျပန်စာသားများကို သေချာဖတ်ရှုပြီး System Prompt စည်းမျဉ်းများအတိုင်း Valid JSON သင်ကြားရေး ရလဒ်ကို ထုတ်ပေးပါ။\n\nအသုံးပြုသူ ညွှန်ကြားချက်: ${targetSection || 'ပုံထဲမှ ဂျပန်စာပိုဒ်အားလုံးကို အစအဆုံး ရှင်းပြပါ'}`
    });

    const payload = {
      systemInstruction: {
        parts: [{ text: buildSystemPrompt(mode) }]
      },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.35,
        responseMimeType: 'application/json'
      }
    };

    const { data, usedModel, didFallback } = await callWithFallback({
      apiKey,
      primaryModel: model || 'gemini-4-hydrogen',
      fallbackModels: SCRIPT_FALLBACKS,
      autoFallback,
      payload,
      onStatus,
      signal
    });

    const text = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim();

    if (!text) {
      throw new Error('AI မှ သင်ခန်းစာ Script ပြန်မရရှိပါ။');
    }

    const structured = parseStructuredJson(text);
    if (!structured.tts_script) {
      throw new Error('TTS Script စာသား ဗလာဖြစ်နေပါသည်။ ပြန်လည်ကြိုးစားပါ။');
    }

    return { lesson: structured, usedModel, didFallback };
  }

  function base64ToUint8Array(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function generateTtsAudio({ apiKey, ttsModel, voiceName, autoFallback, scriptText, onStatus, signal }) {
    const prompt = `အောက်ပါ ဂျပန်စာသင်ကြားရေး Script ကို နွေးထွေးပြီး စိတ်ရှည်သော ဂျပန်စာဆရာမတစ်ယောက်၏ လေသံဖြင့် ရှင်းလင်းပြတ်သားစွာ ဖတ်ပြပေးပါ -\n\n${scriptText}`;

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: voiceName || 'Sulafat'
            }
          }
        }
      }
    };

    const { data, usedModel, didFallback } = await callWithFallback({
      apiKey,
      primaryModel: ttsModel || 'gemini-3.8-flash-tts',
      fallbackModels: TTS_FALLBACKS,
      autoFallback,
      payload,
      onStatus,
      signal
    });

    const inlineData = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    if (!inlineData || !inlineData.data) {
      throw new Error('TTS မှ အသံဒေတာ ပြန်မရရှိပါ။');
    }

    const mime = inlineData.mimeType || 'audio/L16;rate=24000';
    const rateMatch = mime.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
    const pcmBytes = base64ToUint8Array(inlineData.data);

    return { pcmBytes, sampleRate, usedModel, didFallback };
  }

  async function fetchAvailableModels(apiKey) {
    const url = `${API_BASE}/models?pageSize=100&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `API Error (${res.status})`);
    }
    const models = (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => ({
        id: String(m.name || '').replace(/^models\//, ''),
        displayName: m.displayName || m.name
      }))
      .filter((m) => m.id.includes('gemini'))
      .sort((a, b) => a.id.localeCompare(b.id));
    return models;
  }

  async function testApiKey(apiKey) {
    const models = await fetchAvailableModels(apiKey);
    return {
      ok: true,
      count: models.length,
      hasTts: models.some((m) => m.id.includes('tts'))
    };
  }

  return {
    SCRIPT_FALLBACKS,
    TTS_FALLBACKS,
    MODE_LABELS,
    sanitizeRubyHtml,
    escapeHtml,
    generateLessonScript,
    generateTtsAudio,
    fetchAvailableModels,
    testApiKey
  };
})();
