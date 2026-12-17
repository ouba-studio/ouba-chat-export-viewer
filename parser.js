var OubaParser = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../../../brain/87b90c44-5841-4511-9191-36480af01699/scratch/wave4/jan12_dataset/_parser_entry.ts
  var parser_entry_exports = {};
  __export(parser_entry_exports, {
    SAMPLE_EXPORT_TRANSCRIPT: () => SAMPLE_EXPORT_TRANSCRIPT,
    buildOubaContinuationPrompt: () => buildOubaContinuationPrompt,
    conversationToMarkdown: () => conversationToMarkdown,
    conversationToPlainText: () => conversationToPlainText,
    extractTavernCardFromPngBytes: () => extractTavernCardFromPngBytes,
    extractTextFilesFromZip: () => extractTextFilesFromZip,
    mergeParsedExports: () => mergeParsedExports,
    parseExportText: () => parseExportText,
    parsePlainTextTranscript: () => parsePlainTextTranscript
  });
  var QUICK_PRIVATE_MAX_CHARS = 1500;
  function asString(value) {
    return typeof value === "string" ? value.trim() : "";
  }
  function asRecord(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  }
  function decodeBase64Utf8(b64) {
    const cleaned = b64.replace(/\s+/g, "");
    if (typeof Buffer !== "undefined") {
      return Buffer.from(cleaned, "base64").toString("utf8");
    }
    const bin = atob(cleaned);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }
  function extractTavernCardFromPngBytes(bytes) {
    if (bytes.length < 16 || bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) {
      return null;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 8;
    const decoder = new TextDecoder("latin1");
    let fallbackChara = null;
    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset, false);
      const type = decoder.decode(bytes.subarray(offset + 4, offset + 8));
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;
      if (dataEnd > bytes.length) break;
      if (type === "tEXt") {
        const chunkData = bytes.subarray(dataStart, dataEnd);
        const sep = chunkData.indexOf(0);
        if (sep > 0) {
          const keyword = decoder.decode(chunkData.subarray(0, sep)).toLowerCase();
          if (keyword === "ccv3" || keyword === "chara") {
            const rawB64 = decoder.decode(chunkData.subarray(sep + 1));
            try {
              const parsed = JSON.parse(decodeBase64Utf8(rawB64));
              const rec = asRecord(parsed);
              if (rec) {
                if (keyword === "ccv3") return rec;
                fallbackChara = rec;
              }
            } catch {
            }
          }
        }
      }
      offset = dataEnd + 4;
      if (type === "IEND") break;
    }
    return fallbackChara;
  }
  async function extractTextFilesFromZip(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const files = [];
    let eocdOffset = -1;
    const minOffset = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 101010256) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) return files;
    const entryCount = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);
    for (let i = 0; i < entryCount && cdOffset + 46 <= bytes.length; i++) {
      if (view.getUint32(cdOffset, true) !== 33639248) break;
      const compression = view.getUint16(cdOffset + 10, true);
      const compressedSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);
      const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      cdOffset += 46 + nameLen + extraLen + commentLen;
      if (name.endsWith("/") || !/\.(json|jsonl|txt|md|html?|csv)$/i.test(name)) continue;
      if (compressedSize > 25 * 1024 * 1024) continue;
      if (localHeaderOffset + 30 > bytes.length) continue;
      if (view.getUint32(localHeaderOffset, true) !== 67324752) continue;
      const lNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length) continue;
      const slice = bytes.subarray(dataStart, dataEnd);
      try {
        if (compression === 0) {
          files.push({ name, text: decoder.decode(slice) });
        } else if (compression === 8 && typeof DecompressionStream !== "undefined") {
          const stream = new Blob([new Uint8Array(slice)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
          const decompressed = await new Response(stream).arrayBuffer();
          files.push({ name, text: decoder.decode(new Uint8Array(decompressed)) });
        }
      } catch {
      }
    }
    return files;
  }
  function parseTavernCardObject(obj) {
    const data = asRecord(obj.data) ?? obj;
    const spec = asString(obj.spec).toLowerCase();
    const name = asString(data.name) || asString(data.char_name);
    const description = asString(data.description) || asString(data.char_persona);
    const personality = asString(data.personality);
    const scenario = asString(data.scenario) || asString(data.world_scenario);
    const firstMessage = asString(data.first_mes) || asString(data.char_greeting);
    const creatorNotes = asString(data.creator_notes);
    const tags = Array.isArray(data.tags) ? data.tags.map(asString).filter(Boolean).slice(0, 12) : void 0;
    const looksLikeCard = spec.includes("chara_card") || Boolean(name && (description || personality || firstMessage || scenario));
    if (!looksLikeCard || !name) return null;
    return {
      name,
      ...description ? { description } : {},
      ...personality ? { personality } : {},
      ...scenario ? { scenario } : {},
      ...firstMessage ? { firstMessage } : {},
      ...creatorNotes ? { creatorNotes } : {},
      ...tags && tags.length > 0 ? { tags } : {}
    };
  }
  function normalizeMessage(raw, fallbackCharacter) {
    const rec = asRecord(raw);
    if (!rec) return null;
    const author = asRecord(rec.author);
    const candidates = Array.isArray(rec.candidates) ? rec.candidates : null;
    const primaryCandidateId = asString(rec.primary_candidate_id);
    let text = asString(rec.text) || asString(rec.content) || asString(rec.message) || asString(rec.raw_content) || asString(rec.mes);
    if (!text && candidates && candidates.length > 0) {
      const picked = candidates.map(asRecord).find((c) => c && primaryCandidateId && asString(c.candidate_id) === primaryCandidateId) ?? asRecord(candidates[0]);
      text = asString(picked?.raw_content) || asString(picked?.text) || asString(picked?.content);
    }
    if (!text) return null;
    const isHumanFlag = typeof rec.is_human === "boolean" ? rec.is_human : typeof rec.is_user === "boolean" ? rec.is_user : typeof author?.is_human === "boolean" ? author.is_human : null;
    const rawRole = asString(rec.role).toLowerCase();
    const srcChar = asRecord(rec.src__character) ?? asRecord(rec.src_char);
    const senderFromRecord = asString(author?.name) || asString(rec.src__name) || asString(rec.sender) || asString(rec.name) || asString(srcChar?.participant__name) || asString(srcChar?.name);
    let role = "character";
    if (rawRole === "system") {
      role = "system";
    } else if (isHumanFlag === true || rawRole === "user" || rawRole === "human" || /^you$/i.test(senderFromRecord)) {
      role = "user";
    } else if (isHumanFlag === false || rawRole === "assistant" || rawRole === "bot" || rawRole === "character") {
      role = "character";
    }
    const sender = senderFromRecord || (role === "user" ? "You" : fallbackCharacter || "Character");
    const timestamp = asString(rec.create_time) || asString(rec.created_at) || asString(rec.timestamp) || asString(rec.send_date) || void 0;
    return { sender, role, text, ...timestamp ? { timestamp } : {} };
  }
  function extractConversationsFromJson(raw) {
    const conversations = [];
    const pushConv = (rawMessages, titleHint, charHint, idHint, updatedAt) => {
      const messages = rawMessages.map((m) => normalizeMessage(m, charHint)).filter((m) => Boolean(m));
      if (messages.length === 0) return;
      const firstChar = charHint || messages.find((m) => m.role === "character" && !/^you$/i.test(m.sender))?.sender || "Character";
      const title = titleHint || `Chat with ${firstChar}`;
      conversations.push({
        id: idHint || `conv-${conversations.length + 1}`,
        title,
        characterName: firstChar,
        messages,
        ...updatedAt ? { updatedAt } : {}
      });
    };
    const inspectConversationNode = (node, idx) => {
      const rec = asRecord(node);
      if (!rec) return;
      const charObj = asRecord(rec.character) ?? asRecord(rec.src_char) ?? asRecord(rec.bot);
      const charName = asString(rec.character_name) || asString(rec.char_name) || asString(rec.bot_name) || asString(charObj?.name) || asString(charObj?.participant__name) || "";
      const title = asString(rec.title) || asString(rec.name) || (charName ? `Chat with ${charName}` : "");
      const id = asString(rec.external_id) || asString(rec.chat_id) || asString(rec.id) || `chat-${idx + 1}`;
      const updatedAt = asString(rec.last_interaction) || asString(rec.updated_at) || asString(rec.create_time) || void 0;
      const messageArrays = [rec.msgs, rec.messages, rec.turns, rec.history, rec.chat];
      for (const candidate of messageArrays) {
        if (Array.isArray(candidate) && candidate.length > 0) {
          pushConv(candidate, title, charName, id, updatedAt);
          return;
        }
      }
    };
    if (Array.isArray(raw)) {
      const looksLikeMessages = raw.some((item) => {
        const r = asRecord(item);
        return Boolean(r && (r.text || r.content || r.mes || r.raw_content || r.candidates));
      });
      if (looksLikeMessages) {
        pushConv(raw, "", "", "chat-1");
      } else {
        raw.forEach((item, idx) => inspectConversationNode(item, idx));
      }
      return conversations;
    }
    const root = asRecord(raw);
    if (!root) return conversations;
    const listKeys = ["histories", "chats", "conversations", "exported_chats", "data"];
    for (const key of listKeys) {
      const val = root[key];
      if (Array.isArray(val)) {
        val.forEach((item, idx) => inspectConversationNode(item, idx));
        if (conversations.length > 0) return conversations;
      } else if (asRecord(val)) {
        Object.entries(val).forEach(([k, v], idx) => {
          const rec = asRecord(v);
          if (rec) {
            inspectConversationNode({ ...rec, id: rec.id ?? k }, idx);
          } else if (Array.isArray(v)) {
            pushConv(v, k, "", k);
          }
        });
        if (conversations.length > 0) return conversations;
      }
    }
    inspectConversationNode(root, 0);
    return conversations;
  }
  function stripHtmlTags(html) {
    return html.replace(/<script[\s\S]*?<\/script>/gi, "\n").replace(/<style[\s\S]*?<\/style>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/\n{3,}/g, "\n\n").trim();
  }
  function parsePlainTextTranscript(rawText, fileName) {
    const isHtml = /<(?:html|body|div|p|article)\b/i.test(rawText);
    const text = (isHtml ? stripHtmlTags(rawText) : rawText).replace(/\r\n?/g, "\n").trim();
    const lines = text.split("\n");
    const messages = [];
    const linePattern = /^(?:\[([^\]]{3,32})\]\s*)?(?:\*\*|__)?([A-Za-z0-9 _.'-]{1,40})(?:\*\*|__)?\s*:\s*(.+)$/;
    let current = null;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (current) current.text += "\n";
        continue;
      }
      const match = line.match(linePattern);
      if (match) {
        const [, ts, speakerRaw, content] = match;
        const speaker = speakerRaw.trim();
        if (!/^https?$/i.test(speaker) && !/^(note|warning|date|exported|source)$/i.test(speaker)) {
          if (current) {
            current.text = current.text.trim();
            if (current.text) messages.push(current);
          }
          const isUser = /^(you|me|user|human|reader|y\/n)$/i.test(speaker);
          current = {
            sender: speaker,
            role: isUser ? "user" : "character",
            text: content.trim(),
            ...ts ? { timestamp: ts.trim() } : {}
          };
          continue;
        }
      }
      if (current) {
        current.text = `${current.text.trimEnd()}
${line}`;
      } else {
        current = { sender: "Character", role: "character", text: line };
      }
    }
    if (current) {
      current.text = current.text.trim();
      if (current.text) messages.push(current);
    }
    const charName = messages.find((m) => m.role === "character" && !/^character$/i.test(m.sender))?.sender || (fileName ? fileName.replace(/\.[^.]+$/, "") : "Imported Character");
    return {
      format: isHtml ? "html-chat" : "pasted-chat",
      sourceLabel: isHtml ? "HTML chat archive" : "Pasted chat transcript",
      ...fileName ? { fileName } : {},
      conversations: messages.length > 0 ? [
        {
          id: "pasted-1",
          title: `Transcript with ${charName}`,
          characterName: charName,
          messages
        }
      ] : [],
      warnings: messages.length <= 1 ? [
        "Only one continuous block was detected. For multi-turn formatting, use 'Name: message' lines or upload a Character.AI JSON/ZIP export."
      ] : []
    };
  }
  function parseExportText(rawText, fileName) {
    const trimmed = rawText.trim();
    if (!trimmed) {
      return {
        format: "unknown",
        sourceLabel: "Empty input",
        conversations: [],
        warnings: ["Paste a chat log or drop a Character.AI, PolyBuzz, Chai, or Tavern V2 file to begin."]
      };
    }
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      let parsed = null;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const objs = [];
        let ok = true;
        for (const line of lines) {
          try {
            objs.push(JSON.parse(line));
          } catch {
            ok = false;
            break;
          }
        }
        if (ok && objs.length > 0) parsed = objs;
      }
      if (parsed !== null) {
        const rootObj = asRecord(parsed);
        const card = rootObj ? parseTavernCardObject(rootObj) : null;
        const conversations = extractConversationsFromJson(parsed);
        if (card && conversations.length === 0) {
          const opening = card.firstMessage ? [
            {
              id: "card-opening",
              title: `${card.name} \u2014 Character Card`,
              characterName: card.name,
              messages: [
                {
                  sender: card.name,
                  role: "character",
                  text: card.firstMessage
                }
              ]
            }
          ] : [];
          return {
            format: "tavern-card-v2",
            sourceLabel: "Tavern V2 / SillyTavern Character Card",
            ...fileName ? { fileName } : {},
            characterCard: card,
            conversations: opening,
            warnings: []
          };
        }
        if (conversations.length > 0) {
          return {
            format: "character-ai-json",
            sourceLabel: "Character.AI / JSON Chat Export",
            ...fileName ? { fileName } : {},
            ...card ? { characterCard: card } : {},
            conversations,
            warnings: []
          };
        }
      }
    }
    return parsePlainTextTranscript(trimmed, fileName);
  }
  function mergeParsedExports(results, archiveName) {
    const conversations = [];
    const warnings = [];
    let characterCard;
    for (const res of results) {
      if (!characterCard && res.characterCard) characterCard = res.characterCard;
      for (const conv of res.conversations) {
        conversations.push({
          ...conv,
          id: `${conversations.length + 1}-${conv.id}`
        });
      }
      warnings.push(...res.warnings);
    }
    return {
      format: conversations.length > 0 ? "character-ai-json" : characterCard ? "tavern-card-v2" : "unknown",
      sourceLabel: archiveName ? `Archive: ${archiveName}` : "Combined chat export",
      ...archiveName ? { fileName: archiveName } : {},
      ...characterCard ? { characterCard } : {},
      conversations,
      warnings: conversations.length > 0 || characterCard ? [] : warnings.slice(0, 3)
    };
  }
  function conversationToMarkdown(conversation, characterCard) {
    const lines = [`# ${conversation.title}`, ""];
    if (conversation.updatedAt) {
      lines.push(`*Last updated: ${conversation.updatedAt}*`, "");
    }
    if (characterCard) {
      lines.push("## Character Profile", "");
      lines.push(`- **Name:** ${characterCard.name}`);
      if (characterCard.personality) lines.push(`- **Personality:** ${characterCard.personality}`);
      if (characterCard.scenario) lines.push(`- **Scenario:** ${characterCard.scenario}`);
      if (characterCard.description) {
        lines.push("", characterCard.description);
      }
      lines.push("", "---", "");
    }
    lines.push("## Chat Log", "");
    for (const msg of conversation.messages) {
      const ts = msg.timestamp ? ` *(${msg.timestamp})*` : "";
      lines.push(`**${msg.sender}**${ts}:`, "", msg.text, "");
    }
    return lines.join("\n").trim() + "\n";
  }
  function conversationToPlainText(conversation) {
    const header = `${conversation.title}
${"=".repeat(Math.min(60, conversation.title.length))}

`;
    const body = conversation.messages.map((msg) => `${msg.timestamp ? `[${msg.timestamp}] ` : ""}${msg.sender}: ${msg.text}`).join("\n\n");
    return `${header}${body}
`;
  }
  function buildOubaContinuationPrompt(conversation, characterCard) {
    const parts = [];
    const name = characterCard?.name || conversation?.characterName || "My character";
    parts.push(`Continue my private interactive romance story featuring ${name}.`);
    if (characterCard?.description) {
      parts.push(`Character profile: ${characterCard.description.slice(0, 750)}`);
    }
    if (characterCard?.personality) {
      parts.push(`Personality & voice: ${characterCard.personality.slice(0, 350)}`);
    }
    if (characterCard?.scenario) {
      parts.push(`Setting & scenario: ${characterCard.scenario.slice(0, 400)}`);
    }
    if (conversation && conversation.messages.length > 0) {
      const tail = conversation.messages.slice(-8);
      const snippet = tail.map((m) => `${m.sender}: ${m.text.replace(/\s+/g, " ").slice(0, 260)}`).join("\n");
      parts.push(`Pick up cleanly right after these recent moments:
${snippet}`);
    } else if (characterCard?.firstMessage) {
      parts.push(`Opening voice / hook: ${characterCard.firstMessage.slice(0, 500)}`);
    }
    parts.push("Keep the story private to me, maintain strong character voice and slow-burn memory.");
    return parts.join("\n\n").slice(0, QUICK_PRIVATE_MAX_CHARS).trim();
  }
  var SAMPLE_EXPORT_TRANSCRIPT = `Julian Vance: You stayed after the auction gavel fell. Everyone else cleared the ballroom twenty minutes ago.
You: You left your coat on the balcony rail. I figured you were either coming back for it or vanishing before midnight.
Julian Vance: *He leans against the marble doorframe, rain tapping the glass behind him, a faint smirk tugging at the corner of his mouth.* Always keeping track of my exits. You know the board still thinks we're rivals.
You: Let them think that. Tell me what was inside the envelope you slipped into my pocket before the toast.
Julian Vance: The deed to the bookshop on Mercer Street \u2014 and the one promise I never broke. Open it when you're ready to stop pretending we're enemies.`;
  return __toCommonJS(parser_entry_exports);
})();
