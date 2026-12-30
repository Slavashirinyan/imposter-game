// Shared by the WebView, Electron and the room service.
(() => {
  const categories = ['Еда','Животные','Места','Предметы','Профессии','Спорт'];
  const repo = 'Slavashirinyan/imposter-game';
  const path = 'backend/dictionary.json';
  const sha = /^[a-f0-9]{40}$/;
  const base = {rev:'base', history:[], words:null};

  function validate(words) {
    if (!words || typeof words !== 'object' || Object.keys(words).length !== categories.length)
      throw Error('dictionary_categories');
    const text = value => typeof value === 'string' && value.trim() === value && value.length > 0 &&
      [...value].length <= 100 && !/[\u0000-\u001f\u007f]/.test(value);
    for (const category of categories) {
      const items = words[category];
      if (!Array.isArray(items) || !items.length) throw Error('dictionary_empty');
      const seen = new Set();
      for (const item of items) {
        const word = typeof item === 'string' ? item : item?.word;
        if (!text(word) || seen.has(word.toLowerCase())) throw Error('dictionary_word');
        if (typeof item !== 'string' && (!text(item.hint) || Object.keys(item).length !== 2 ||
            item.hint.toLowerCase().includes(word.toLowerCase()))) throw Error('dictionary_hint');
        seen.add(word.toLowerCase());
      }
    }
    if (new TextEncoder().encode(JSON.stringify(words)).length > 96*1024) throw Error('dictionary_size');
    return words;
  }

  function history(value) {
    return Array.isArray(value) && value.length <= 30 && value.every(s => typeof s === 'string' && sha.test(s))
      ? value : [];
  }

  function choose(cache, peers) {
    // Select an advertised tip only when every other device knows it as an ancestor.
    const chains = [cache[0]?.history || [], ...peers.map(history)];
    if (chains.some(chain => !chain.length)) return base;
    for (const chain of chains) {
      if (!chains.every(other => other.includes(chain[0]))) continue;
      return cache.find(pack => pack.rev === chain[0]) || base;
    }
    return base;
  }

  async function boundedJSON(response, limit) {
    if (!response.ok || Number(response.headers.get('content-length')) > limit) throw Error('download');
    const reader = response.body.getReader(), decoder = new TextDecoder('utf-8',{fatal:true});
    let total = 0, raw = '';
    try {
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        total += value.length;
        if (total > limit) { await reader.cancel(); throw Error('size'); }
        raw += decoder.decode(value,{stream:true});
      }
      return JSON.parse(raw + decoder.decode());
    } finally { reader.releaseLock(); }
  }

  async function refresh(previous, fetcher = fetch, onDownload = () => {}, lang="ru") {
    const path=["uz","en"].includes(lang)?"backend/dictionary."+lang+".json":"backend/dictionary.json";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const options = {signal:controller.signal, credentials:'omit', headers:{Accept:'application/vnd.github+json'}};
      const url = 'https://api.github.com/repos/' + repo + '/commits?sha=main&path=' + encodeURIComponent(path) + '&per_page=30';
      const commits = await boundedJSON(await fetcher(url, options), 512*1024);
      if (!Array.isArray(commits) || !commits.length) throw Error('no_published_dictionary');
      const chain = history(commits.map(c => c.sha));
      if (!chain.length) throw Error('invalid_revision');
      if (previous?.rev === chain[0]) return previous;
      onDownload();
      const raw = 'https://raw.githubusercontent.com/' + repo + '/' + chain[0] + '/' + path;
      const words = validate(await boundedJSON(await fetcher(raw, {signal:controller.signal,credentials:'omit'}), 112*1024));
      return {rev:chain[0], history:chain, words};
    } finally { clearTimeout(timer); }
  }

  globalThis.ImposterDictionary = Object.freeze({categories, base, history, validate, choose, refresh});
})();
