(() => {
  const P = window.OubaParser;
  const $ = (id) => document.getElementById(id);
  let current = null;
  let convIdx = 0;

  function slug(s) {
    return (s || 'chat-export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'chat-export';
  }
  function download(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(u);
  }
  function showErr(msg) {
    const el = $('errBox');
    if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
    el.textContent = msg; el.classList.remove('hidden');
  }
  function render() {
    if (!current) {
      $('resultSection').classList.add('hidden');
      $('clearBtn').classList.add('hidden');
      return;
    }
    $('resultSection').classList.remove('hidden');
    $('clearBtn').classList.remove('hidden');
    $('promptWrap').classList.add('hidden');

    if (current.warnings && current.warnings.length) {
      $('warnBox').textContent = current.warnings.join(' · ');
      $('warnBox').classList.remove('hidden');
    } else {
      $('warnBox').classList.add('hidden');
    }

    const cardEl = $('cardBox');
    if (current.characterCard) {
      const c = current.characterCard;
      cardEl.innerHTML = '';
      const h = document.createElement('strong');
      h.textContent = 'Character Card: ' + c.name;
      cardEl.appendChild(h);
      const dl = document.createElement('dl');
      for (const [label, val] of [['Description', c.description], ['Personality', c.personality], ['Scenario', c.scenario], ['First Message', c.firstMessage]]) {
        if (!val) continue;
        const dt = document.createElement('dt'); dt.textContent = label;
        const dd = document.createElement('dd'); dd.textContent = val;
        dl.append(dt, dd);
      }
      cardEl.appendChild(dl);
      cardEl.classList.remove('hidden');
    } else {
      cardEl.classList.add('hidden');
    }

    const sel = $('convSelect');
    sel.innerHTML = '';
    if (current.conversations.length > 1) {
      current.conversations.forEach((c, i) => {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = c.title + ' (' + c.messages.length + ' msgs)';
        sel.appendChild(opt);
      });
      sel.value = String(convIdx);
      sel.classList.remove('hidden');
    } else {
      sel.classList.add('hidden');
    }

    const conv = current.conversations[convIdx] || null;
    const q = $('searchInput').value.trim().toLowerCase();
    const list = $('msgList');
    list.innerHTML = '';
    if (!conv) {
      $('statsLabel').textContent = 'Format: ' + current.format + ' · 0 messages';
      return;
    }
    const msgs = q ? conv.messages.filter(m => m.text.toLowerCase().includes(q) || m.sender.toLowerCase().includes(q)) : conv.messages;
    $('statsLabel').textContent = current.format + ' · ' + msgs.length + ' / ' + conv.messages.length + ' messages';
    for (const m of msgs) {
      const div = document.createElement('div');
      div.className = 'msg ' + (m.role === 'user' ? 'user' : 'char');
      const s = document.createElement('div');
      s.className = 'sender';
      const sName = document.createElement('span'); sName.textContent = m.sender;
      s.appendChild(sName);
      if (m.timestamp) {
        const ts = document.createElement('span'); ts.style.color = '#9aa0b4'; ts.style.fontWeight = '400'; ts.textContent = m.timestamp;
        s.appendChild(ts);
      }
      const b = document.createElement('div'); b.className = 'body'; b.textContent = m.text;
      div.append(s, b);
      list.appendChild(div);
    }
  }

  async function handleFiles(fileList) {
    if (!fileList || !fileList.length) return;
    showErr('');
    try {
      const batch = [];
      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.png')) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const cardObj = P.extractTavernCardFromPngBytes(bytes);
          if (cardObj) batch.push(P.parseExportText(JSON.stringify(cardObj), file.name));
          else batch.push({ format: 'unknown', sourceLabel: file.name, fileName: file.name, conversations: [], warnings: ['No Tavern V2 / CCv3 metadata found in ' + file.name] });
        } else if (lower.endsWith('.zip')) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const entries = await P.extractTextFilesFromZip(bytes);
          if (!entries.length) batch.push({ format: 'unknown', sourceLabel: file.name, fileName: file.name, conversations: [], warnings: ['No readable JSON/TXT/HTML files inside ' + file.name] });
          else for (const e of entries) {
            const parsed = P.parseExportText(e.text, e.name);
            if (parsed.conversations.length || parsed.characterCard) batch.push(parsed);
          }
        } else {
          batch.push(P.parseExportText(await file.text(), file.name));
        }
      }
      if (!batch.length) { showErr('No readable chats or character cards found.'); return; }
      current = batch.length === 1 ? batch[0] : P.mergeParsedExports(batch, fileList[0].name);
      convIdx = 0; $('searchInput').value = '';
      render();
    } catch (e) {
      showErr('Could not parse file locally: ' + (e && e.message ? e.message : String(e)));
    }
  }

  $('pickBtn').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', (e) => handleFiles(e.target.files));
  $('dropzone').addEventListener('dragover', (e) => { e.preventDefault(); $('dropzone').classList.add('drag'); });
  $('dropzone').addEventListener('dragleave', () => $('dropzone').classList.remove('drag'));
  $('dropzone').addEventListener('drop', (e) => { e.preventDefault(); $('dropzone').classList.remove('drag'); handleFiles(e.dataTransfer.files); });
  $('sampleBtn').addEventListener('click', () => {
    $('pasteBox').value = P.SAMPLE_EXPORT_TRANSCRIPT;
    current = P.parseExportText(P.SAMPLE_EXPORT_TRANSCRIPT, 'sample-story.txt');
    convIdx = 0; $('searchInput').value = ''; showErr(''); render();
  });
  $('parsePasteBtn').addEventListener('click', () => {
    const val = $('pasteBox').value.trim();
    if (!val) { showErr('Paste a chat transcript first or click Load sample chat.'); return; }
    current = P.parseExportText(val, 'pasted-chat.txt');
    convIdx = 0; $('searchInput').value = ''; showErr(''); render();
  });
  $('clearBtn').addEventListener('click', () => { current = null; $('pasteBox').value = ''; $('searchInput').value = ''; showErr(''); render(); });
  $('convSelect').addEventListener('change', (e) => { convIdx = Number(e.target.value) || 0; render(); });
  $('searchInput').addEventListener('input', () => render());
  $('dlMdBtn').addEventListener('click', () => {
    const conv = current && current.conversations[convIdx]; if (!conv) return;
    download(slug(conv.title) + '.md', P.conversationToMarkdown(conv), 'text/markdown;charset=utf-8');
  });
  $('dlTxtBtn').addEventListener('click', () => {
    const conv = current && current.conversations[convIdx]; if (!conv) return;
    download(slug(conv.title) + '.txt', P.conversationToPlainText(conv), 'text/plain;charset=utf-8');
  });
  $('continueBtn').addEventListener('click', () => {
    const conv = current && current.conversations[convIdx];
    const prompt = P.buildOubaContinuationPrompt(conv || null, current && current.characterCard);
    $('promptBox').textContent = prompt;
    $('promptWrap').classList.remove('hidden');
  });
  $('copyPromptBtn').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('promptBox').textContent || '');
    $('copyPromptBtn').textContent = 'Copied!';
    setTimeout(() => { $('copyPromptBtn').textContent = 'Copy prompt'; }, 1500);
  });
})();
