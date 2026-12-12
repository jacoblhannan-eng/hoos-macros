/* Advanced rules: full-sentence rewrites, cross-document consistency, fluency, engagement,
 * genre/audience fit. Registered into GrammarEngine and run on every check. */
(function (root) {
  const D = root.GrammarData;
  const M = root.Morph;
  const rules = (root.GrammarEngineRules = root.GrammarEngineRules || []);

  const MODALS = 'will|would|can|could|should|must|might|may|shall';
  const DETS = 'the|a|an|my|our|your|his|her|their|its|this|that|these|those|some|many|several|all|both|each|every|no|any|two|three|four|five|six|seven|eight|nine|ten';
  const PRON_SUBJ = /^(I|you|he|she|it|we|they)$/i;
  const FINITE = /\b(is|are|was|were|am|has|have|had|do|does|did|will|would|can|could|should|must|might|may|shall)\b/i;

  rules.push(function advanced(c) {
    const { text, opts, sentences, add, each, phraseRule, prevWord, nextWord, matchCase, cap, lower1, keepApos, wordsIn, sentenceAt, isSentenceStart, normApos, altern, keysOf } = c;
    const domain = opts.domain || 'general';
    const tone = opts.tone || 'neutral';
    const formalish = tone === 'formal' || domain === 'academic' || domain === 'business';
    const sentCtx = (sn) => (sn ? { ctxStart: sn.start, ctxEnd: sn.end } : {});
    const verbSet = new Set([...Object.keys(D.baseToThird), ...Object.values(D.baseToThird).filter(Boolean), ...Object.keys(D.pastToBase), 'is', 'are', 'was', 'were', 'has', 'have', 'had']);

    // ---------- helpers ----------
    const lowerNP = (np) => {
      const w = np.split(/\s+/)[0];
      if (/^(I)$/.test(w)) return np;
      if (new RegExp('^(' + DETS + '|it|he|she|we|they|you|someone|everyone|nobody|people)$', 'i').test(w)) return lower1(np);
      return np; // proper noun: keep
    };
    const toObject = (np) => { const k = np.toLowerCase(); return M.SUBJ_TO_OBJ[k] ? M.SUBJ_TO_OBJ[k] : lowerNP(np); };
    const toSubject = (np) => { const k = np.toLowerCase(); return M.OBJ_TO_SUBJ[k] ? M.OBJ_TO_SUBJ[k] : np; };
    const looksLikeNP = (np, max = 8) => {
      const ws = wordsIn(np);
      if (!ws.length || ws.length > max || /[,;:()"“”]/.test(np)) return false;
      if (FINITE.test(np) && !/^(this|that|these|those)$/i.test(ws[0].w)) return false;
      if (ws.some((w, k) => k > 0 && /^(I|we|he|she|they)$/.test(w.w))) return false;
      if (ws.some((w) => D.pastToBase[w.lw] && !/^(left|found|set|cut|put|read)$/.test(w.lw))) return false;
      if (/^(and|but|or|so|then|also|which|that|who)$/i.test(ws[0].w)) return false;
      return true;
    };

    // ===================== CLARITY: passive voice -> active rewrite =====================
    if (domain !== 'creative') {
      const PART = '([a-z]{3,}ed|' + D.irregularParticiples.join('|') + ')';
      const re = new RegExp('\\b((?:has|have|had)\\s+been|(?:' + MODALS + ')(?:\\s+not)?\\s+be|(?:is|are|am|was|were)\\s+being|(?:am|is|are|was|were)(?:\\s+not|n[\'’]t)?)\\s+(?:(\\w+ly)\\s+)?' + PART + '\\b', 'gi');
      each(re, (m, i) => {
        const aux = m[1].toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'");
        const adv = m[2] || '';
        const part = m[3].toLowerCase();
        if (/^(located|situated|based|set|born|known|called|named|used|supposed|done|gone|finished|lost|stuck)$/.test(part)) return;
        if (/^(need|seed|feed|bed|red|shed|speed|breed|proceed|exceed|succeed|indeed|embed|hundred|sacred|naked|wicked|ragged|rugged|beloved|aged|tired|scared|learned|interested)$/.test(part)) return;
        if (/^ly$/.test(adv)) return;
        const sn = sentenceAt(i);
        if (!sn) return;
        const partEnd = i + m[0].length;
        // clause start
        const before = text.slice(sn.start, i);
        let cs = 0, rel = '';
        const bre = /(?:[,;:]\s+|\b(that|which|who|because|although|though|when|while|if|since|unless|whereas|after|before|until|where|and|but)\s+)/gi;
        let bm;
        while ((bm = bre.exec(before))) { cs = bm.index + bm[0].length; rel = (bm[1] || '').toLowerCase(); }
        let clauseStart = sn.start + cs;
        let subj = text.slice(clauseStart, i).trim();
        if ((rel === 'and' || rel === 'but') && !subj) return;
        // agent: "by X" shortly after the participle
        const after = text.slice(partEnd, sn.end);
        const am = /^((?:\s+(?!by\b)[a-z']+){0,4}?)\s+by\s+((?:(?:the|a|an|my|our|your|his|her|their|its|this|that|these|those|some|many|several|both|all|each|every|\d+)\s+)?(?:[A-Za-z][\w'-]*)(?:\s+(?:of\s+(?:the\s+)?)?[A-Za-z][\w'-]*){0,3}?)(?=\s*(?:[,.;:!?)]|$|\s+(?:at|in|on|for|with|during|after|before|because|when|while|to|from|since|until|yesterday|today|tonight|tomorrow|last|this|next|every|and\s+(?:then|was|were|is|are)|but|so|which|who|that|as|if|than|without|over|under|into|through|across|around|before|instead)\b))/.exec(after);
        let agent = null, middle = '', fixEnd = partEnd;
        if (am) {
          const ag = am[2].trim();
          if (!/^(\d|then|now|far|hand|email|e-mail|mail|phone|mistake|accident|default|design|chance|car|bus|train|plane|air|sea|law|midnight|noon|tomorrow|today|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|the end|the time|the way|way|means|nature|name|heart|night|day|myself|yourself|himself|herself|itself|ourselves|themselves)\b/i.test(ag) && !/\bdeadline\b|\bend of\b/i.test(ag)) {
            agent = ag; middle = am[1].trim(); fixEnd = partEnd + am[0].length;
          }
        }
        if (!agent && D.statePastParticiples.has(part)) return;
        // adjectival "-ed" (feelings, degree adverbs) is a description, not an action
        if (!agent && /^(really|very|so|too|extremely|quite|pretty|rather|fairly|totally|completely|absolutely|deeply|highly|truly|incredibly|somewhat|slightly|a bit)$/i.test(adv)) return;
        if (!agent && (Object.values(D.feelingAdj || {}).includes(part) || /^(dis|un)?(appoint|satisf|interest|excit|bor|frustrat|annoy|amaz|surpris|worr|scar|confus|tir|embarrass|impress|relax|delight|thrill|shock|disgust|stress|overwhelm|fascinat|terrifi|horrifi|exhaust)/.test(part) || /^dissap|^disapoint/.test(part))) return;
        if (!agent && (domain === 'academic' || domain === 'casual')) return; // agentless passive is conventional there
        if (!agent && middle) return;
        const neg = /not|n't/.test(aux);
        const contracted = /n't/.test(aux);
        const base = M.toBase(part);
        const tense = /^(has|have) been/.test(aux) ? 'perf' : /^had been/.test(aux) ? 'pluperf' : new RegExp('^(' + MODALS + ')').test(aux) ? 'modal' : /being/.test(aux) ? (/^(was|were)/.test(aux) ? 'pastprog' : 'presprog') : /^(was|were)/.test(aux) ? 'past' : 'pres';
        const conj = (actor) => {
          const pl = actor ? M.isPluralNP(actor) : false;
          const isI = /^I$/.test(actor || ''), isYou = /^you$/i.test(actor || '');
          const plural = pl === true || isYou;
          switch (tense) {
            case 'past': return neg ? (contracted ? "didn't " : 'did not ') + base : M.participleToPast(part);
            case 'pres': return neg ? (plural || isI ? (contracted ? "don't " : 'do not ') : (contracted ? "doesn't " : 'does not ')) + base : (plural || isI ? base : M.thirdPerson(base));
            case 'perf': return (plural || isI ? 'have ' : 'has ') + M.participleOf(base);
            case 'pluperf': return 'had ' + M.participleOf(base);
            case 'modal': return aux.replace(/\s+be$/, '') + ' ' + base;
            case 'presprog': return (isI ? 'am ' : plural ? 'are ' : 'is ') + M.ingOf(base);
            case 'pastprog': return (plural ? 'were ' : 'was ') + M.ingOf(base);
          }
          return null;
        };
        const advPart = adv ? adv.toLowerCase() + ' ' : '';
        const ctx = sentCtx(sn);
        // relative clause: "the report that was written by Sam" -> "the report that Sam wrote"
        if (!subj && /^(that|which|who)$/.test(rel)) {
          if (!agent) return;
          const actor = toSubject(agent);
          const v = conj(actor);
          const relWord = rel === 'who' ? 'whom' : rel;
          const relStart = clauseStart - rel.length - 1;
          if (text.slice(relStart, clauseStart).trim().toLowerCase() !== rel) return;
          const rep = relWord + ' ' + lowerNP(actor) + ' ' + advPart + v + (middle ? ' ' + middle : '');
          add(Object.assign({ start: i, end: partEnd, fixStart: relStart, fixEnd, wide: true, category: 'clarity', sub: 'Passive voice', rule: 'passive-voice', title: 'Rewrite in active voice', message: `Naming the doer first ("${actor}") makes this clause more direct.`, replacements: [keepApos(text.slice(relStart, relStart + 1), rep)] }, ctx));
          return;
        }
        if (!looksLikeNP(subj)) return;
        if (/^(it|there)$/i.test(subj)) return;
        if (/\b(me|him|her|us|them|I|he|she|we|they)\s+and\b|\band\s+(me|him|her|us|them|I|he|she|we|they)\b/i.test(subj)) return;
        const atStart = clauseStart === sn.start;
        const obj = toObject(subj);
        const build = (actor) => {
          const v = conj(actor);
          if (!v) return null;
          let s = (atStart ? cap(actor) : lowerNP(actor)) + ' ' + advPart + v + ' ' + obj + (middle ? ' ' + middle : '');
          if (atStart && actor === 'I') s = 'I' + s.slice(1);
          return s;
        };
        let reps, msg;
        if (agent) {
          const actor = toSubject(agent);
          reps = [build(actor)];
          msg = `This is passive voice ("${subj} ${m[1].toLowerCase()} ${part} by ${agent}"). Putting the doer first makes the sentence shorter and more direct.`;
        } else {
          reps = [build('we'), build('someone')].filter(Boolean);
          if (domain === 'business' || tone === 'persuasive') reps = [build('we'), build('our team'), build('someone')].filter(Boolean);
          msg = `This passive sentence doesn't say who ${m[1].toLowerCase().replace(/ not|n't/, '')} doing the action. Naming the doer is clearer; replace "we/someone" with the right person if needed.`;
        }
        reps = reps.filter(Boolean);
        if (!reps.length) return;
        add(Object.assign({ start: i, end: partEnd, fixStart: clauseStart, fixEnd, wide: true, category: 'clarity', sub: 'Passive voice', rule: 'passive-voice', title: 'Rewrite in active voice', message: msg, replacements: reps }, ctx));
      });
    }

    // ===================== CLARITY: "There are many people who…" / "It is clear that…" / clefts =====================
    sentences.forEach((sn) => {
      const t = sn.text;
      let m = /^There\s+(is|are|was|were)\s+((?:a|an|the|many|some|several|few|a few|no|two|three|four|five|numerous|lots of|plenty of|countless)\s+)?([a-z]+(?:[\s-][a-z]+){0,2}?)\s+(who|that)\s+([a-z']+)\b/i.exec(t);
      if (m && verbSet.has(m[5].toLowerCase()) || (m && /ed$|s$/.test(m[5]) && !/ss$/.test(m[5]))) {
        const np = (m[2] || '') + m[3];
        add({ start: sn.start, end: sn.start + m[0].length, wide: true, ...sentCtx(sn), category: 'clarity', sub: 'Wordiness', rule: 'there-is-rewrite', title: 'Get to the point', message: `"There ${m[1]} … ${m[4]}" delays the real subject. Starting with "${np}" is shorter and stronger.`, replacements: [cap(np) + ' ' + m[5]] });
      }
      m = new RegExp('^It\\s+(is|was)\\s+(' + Object.keys(D.itIsAdj).join('|') + ')\\s+that\\s+([A-Za-z]+)', 'i').exec(t);
      if (m) {
        const nxt = /^(I|[A-Z][a-z]+[A-Z]|[A-Z]{2,})$/.test(m[3]) || (/^[A-Z]/.test(m[3]) && !/^(The|A|An|This|That|These|Those|It|We|They|He|She|You|Our|My|Their|His|Her|Its|There|Some|Many|Most|All|No)$/.test(m[3])) ? m[3] : lower1(m[3]);
        add({ start: sn.start, end: sn.start + m[0].length - m[3].length - 1, fixStart: sn.start, fixEnd: sn.start + m[0].length, wide: true, ...sentCtx(sn), category: 'clarity', sub: 'Wordiness', rule: 'it-is-adj-that', title: 'Tighten the opening', message: `"It ${m[1]} ${m[2]} that" takes four words to say what one adverb can.`, replacements: [D.itIsAdj[m[2].toLowerCase()] + ' ' + nxt] });
      }
      m = /^It\s+(is|was)\s+((?:the|my|our|his|her|their)\s+[a-z]+|[A-Z][a-z]+)\s+(who|that)\s+([a-z]+)\b/.exec(t);
      if (m && (/ed$/.test(m[4]) || D.pastToBase[m[4]] || /[^s]s$/.test(m[4]))) {
        add({ start: sn.start, end: sn.start + m[0].length, wide: true, ...sentCtx(sn), category: 'clarity', sub: 'Wordiness', rule: 'cleft-rewrite', title: 'Simplify the sentence', message: `"It ${m[1]} … ${m[3]}" is a roundabout structure. Lead with the subject instead.`, replacements: [cap(m[2]) + ' ' + m[4]] });
      }
    });
    phraseRule(D.nominalizations, { category: 'clarity', sub: 'Wordiness', rule: 'nominalization', title: 'Use a direct verb', message: (w, r) => `"${w}" hides the action in a noun. "${r[0]}" is shorter and more direct.` });

    // ===================== CLARITY: long sentences (only when a clean split exists) =====================
    const longLimit = ({ academic: 45, business: 30, casual: 32, creative: 55, general: 35 }[domain] || 35) + (tone === 'formal' ? 5 : 0);
    sentences.forEach((sn) => {
      const ws = wordsIn(sn.text, sn.start);
      if (ws.length <= longLimit) return;
      const cands = [];
      const sr = /(,\s+(and|but|so|yet)\s+|;\s+|,\s+(which)\s+(?=(?:is|was|means|meant|makes|made|led|leads|has|had|caused|causes|allows|allowed|gives|gave|shows|showed)\b))(\S+)/g;
      let sm;
      while ((sm = sr.exec(sn.text))) {
        const idx = sn.start + sm.index;
        const left = wordsIn(text.slice(sn.start, idx)).length, right = ws.length - left;
        if (left < 8 || right < 8) continue;
        const next = sm[4];
        const conjw = (sm[2] || sm[3] || '').toLowerCase();
        if (conjw !== 'which') {
          // second half must be a full clause: subject + verb within the next few words
          const tail = text.slice(idx + sm[1].length, idx + sm[1].length + 80);
          if (!/^(I|we|he|she|it|they|you|there|this|that|these|those|the|a|an|my|our|his|her|their|its|[A-Z][a-z]+)\b(?:\s+[\w'-]+){0,4}?\s+(is|are|was|were|has|have|had|will|would|can|could|should|did|does|do|[a-z]+ed|[a-z]{3,}s)\b/.test(tail)) continue;
        }
        cands.push({ idx, len: sm[1].length + next.length, next, conjw, left, right });
      }
      if (!cands.length) return;
      cands.sort((a, b) => Math.abs(a.left - a.right) - Math.abs(b.left - b.right));
      const sp = cands[0];
      const nxt = sp.next === 'I' || /^[A-Z]/.test(sp.next) && !/^(The|A|An|This|That|These|Those|It|We|They|He|She|You|There|My|Our|His|Her|Their|Its)$/.test(sp.next) ? sp.next : lower1(sp.next);
      const capNext = /^[a-z]/.test(nxt) ? cap(nxt) : nxt;
      let rep;
      if (sp.conjw === 'but') rep = formalish ? '. However, ' + nxt : '. But ' + nxt;
      else if (sp.conjw === 'so') rep = formalish ? '. As a result, ' + nxt : '. So ' + nxt;
      else if (sp.conjw === 'yet') rep = '. Yet ' + nxt;
      else if (sp.conjw === 'which') rep = '. This ' + nxt;
      else rep = '. ' + capNext;
      add({ start: sp.idx, end: sp.idx + sp.len, fixStart: sp.idx, fixEnd: sp.idx + sp.len, wide: true, ...sentCtx(sn), category: 'clarity', sub: 'Readability', rule: 'long-sentence', title: 'Split this long sentence', message: `At ${ws.length} words this sentence is hard to follow (aim for under ${longLimit} in ${domain === 'general' ? 'general' : domain} writing). It splits cleanly here into two complete sentences of ${sp.left} and ${sp.right} words.`, replacements: [rep] });
    });

    // ===================== SYNTAX: dangling modifiers with rewrites, misplaced "only" =====================
    sentences.forEach((sn) => {
      const t = sn.text;
      const comma = t.indexOf(',');
      if (comma < 0 || comma > 90) return;
      const after = /^,\s+(the|it|there|this|my|our|his|her|their|your|a|an)\s+(\w+)/i.exec(t.slice(comma));
      if (!after) return;
      const opener = t.slice(0, comma);
      if (/\b(I|we|you|he|she|they)\b/.test(opener)) return;
      let reps = null, m;
      const BAD = /^(During|Morning|Evening|Nothing|Something|Everything|Anything|According|Including|Regarding|Considering|Concerning|Given|Speaking|Generally|Assuming|Following|Bring|Being|Thing|King|Spring|String|Ring|Wedding|Building|Pudding|Ceiling|Sibling|Feeling|Seeing|Darling|Interesting|Exciting|Amazing|Surprisingly|Judging|Notwithstanding|Excluding|Barring|Pending|Owing|Starting|Beginning|Ending|Moving|Going|Looking|Turning|Coming|Returning|Speaking|Putting|Taking)$/;
      if ((m = /^(While|When)\s+([a-z]+ing)\b(.*)$/.exec(opener))) {
        reps = [`${m[1]} I was ${m[2]}${m[3]}`, `${m[1]} we were ${m[2]}${m[3]}`];
      } else if ((m = /^(After|Before|Upon|On)\s+([a-z]+ing)\b(.*)$/.exec(opener))) {
        const past = M.pastOf(M.ingToBase(m[2]));
        const conjw = /^(Upon|On)$/.test(m[1]) ? 'When' : m[1];
        reps = [`${conjw} I ${past}${m[3]}`, `${conjw} we ${past}${m[3]}`];
      } else if ((m = /^Having\s+([a-z]+)\b(.*)$/.exec(opener))) {
        reps = [`After I had ${m[1]}${m[2]}`, `After we had ${m[1]}${m[2]}`];
      } else if ((m = /^([A-Z][a-z]+ing)\b(.*)$/.exec(opener)) && !BAD.test(m[1]) && wordsIn(opener).length >= 2) {
        reps = [`While I was ${lower1(m[1])}${m[2]}`, `While we were ${lower1(m[1])}${m[2]}`];
      }
      if (!reps) return;
      add({ start: sn.start, end: sn.start + comma, fixStart: sn.start, fixEnd: sn.start + comma, wide: true, ...sentCtx(sn), category: 'syntax', sub: 'Modifiers', rule: 'dangling-modifier', title: 'Dangling modifier', message: `The opening phrase has no doer, so it seems to describe "${after[1]} ${after[2]}". Add who is doing the action (change "I/we" if someone else did it).`, replacements: reps });
    });
    each(/\b(I|we|you|he|she|they)\s+(only)\s+(have|has|had|need|needs|needed|want|wants|wanted|ate|bought|spent|took|got|found|saw|made|read|use|used|paid|earned|own|owns|know|knew|slept|sold|won|lost|scored)\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d+|a few|a little|a single|half|once|twice)\b/gi, (m, i) => {
      const s = i + m[1].length + 1;
      add({ start: s, end: i + m[0].length, category: 'syntax', sub: 'Modifiers', rule: 'misplaced-only', title: 'Move "only" next to what it limits', message: `"Only" should sit right before the word it limits. You mean "only ${m[4]}", not "only ${m[3]}".`, replacements: [`${m[3]} only ${m[4]}`] });
    });

    // ===================== GRAMMAR: tricky agreement =====================
    const SING = { are: 'is', were: 'was', have: 'has', do: 'does', "don't": "doesn't", "aren't": "isn't", "weren't": "wasn't", "haven't": "hasn't" };
    const PLUR = { is: 'are', was: 'were', has: 'have', does: 'do', "doesn't": "don't", "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't" };
    const verbFix = (m, i, v, map, title, msg) => {
      const s = i + m[0].length - v.length;
      const rep = map[normApos(v).toLowerCase()];
      if (rep) add({ start: s, end: s + v.length, category: 'grammar', sub: 'Subject-verb agreement', rule: 'sva-tricky', title, message: msg, replacements: [keepApos(v, matchCase(v, rep))] });
    };
    each(/\b(one|each|either|neither|every one|any one)\s+of\s+(?:the|these|those|my|our|your|their|his|her|its|them|us)\b((?:\s+(?!who\b|that\b|which\b)[a-z]+){0,3}?)\s+(are|were|have|do|don['’]t|aren['’]t|weren['’]t|haven['’]t)\b/gi, (m, i) => {
      if (/\b(who|that|which)\b/i.test(m[2])) return;
      verbFix(m, i, m[3], SING, 'Match the verb to "' + m[1] + '"', `The subject is "${m[1]}", which is singular. The plural noun after "of" doesn't change that.`);
    });
    each(/\b(the number of)\s+(?:[a-z]+\s+){0,3}?(are|were|have)\b/gi, (m, i) => verbFix(m, i, m[2], SING, 'Use a singular verb', '"The number of …" refers to one number, so it takes a singular verb.'));
    each(/\b(a number of)\s+(?:[a-z]+\s+){0,3}?(is|was|has)\b/gi, (m, i) => verbFix(m, i, m[2], PLUR, 'Use a plural verb', '"A number of …" means "several", so it takes a plural verb.'));
    sentences.forEach((sn) => {
      const m = /^(The|A|An|This|That|Each|Every|One)\s+((?:[a-z]+\s+)?([a-z]+))\s+of\s+(?:the\s+|these\s+|those\s+|our\s+|my\s+|their\s+|your\s+|its\s+|his\s+|her\s+|all\s+)?(?:[a-z]+\s+)?([a-z]+s)\s+(are|were|have|aren['’]t|weren['’]t|haven['’]t)\b/.exec(sn.text);
      if (!m) return;
      const head = m[3];
      if (/s$/.test(head) || D.collectiveHeads.has(head) || /(ss|us|is)$/.test(m[4])) return;
      verbFix(m, sn.start, m[5], SING, 'Make the verb agree with the main noun', `The subject is "${m[1].toLowerCase()} ${m[2]}" (singular), not "${m[4]}". The verb should agree with "${head}".`);
    });
    each(/\b(each|every)\s+([a-z]+)\s+(are|were|have|don['’]t)\b/gi, (m, i) => {
      if (/s$/.test(m[2]) || /^(one|other|single|day|week|time)$/.test(m[2]) && false) return;
      verbFix(m, i, m[3], SING, 'Use a singular verb', `"${m[1]} ${m[2]}" is singular.`);
    });
    each(/\b(Here|There)(['’]s|\s+is)\s+(?:the|some|my|our|your|two|three|four|five|several|many|a few|lots of)\s+(?:[a-z]+\s+)?([a-z]+s)\b(?!['’])/gi, (m, i) => {
      if (/(ss|us|is|news|series|species|ics)$/.test(m[3])) return;
      const s = i, e = i + m[1].length + m[2].length;
      add({ start: s, end: e, category: 'grammar', sub: 'Subject-verb agreement', rule: 'sva-tricky', title: `Use "${m[1]} are"`, message: `The subject comes after "${m[1].toLowerCase()}" and it's plural ("${m[3]}"), so use "are".`, replacements: [m[1] + ' are'] });
    });
    // "The results was good" -> plural noun subject with a singular verb
    each(/\b(the|these|those|my|our|your|their|his|her|its|all|many|several|some|both|two|three|four|five|most|few)\s+(?:([a-z]+)\s+)?([a-z]{3,}s)\s+(is|was|has|does|isn['’]t|wasn['’]t|hasn['’]t|doesn['’]t)\b/gi, (m, i) => {
      const noun = m[3].toLowerCase(), mod = (m[2] || '').toLowerCase();
      if (/(ss|us|is|ics|ness|ous)$/.test(noun)) return;
      if (/^(news|series|species|means|lens|gas|bus|plus|alias|canvas|bias|chaos|apparatus|headquarters|crossroads|whereabouts|always|perhaps|towards|afterwards|sometimes|is|was|has|this|thus|yes|its|his|hers|ours|yours|theirs|less|unless|across|princess|class|glass|pass|boss|kudos|ethos|status|campus|virus|census|focus|bonus|thesis|basis|analysis|crisis|emphasis|axis)$/.test(noun)) return;
      if (/^(a|an|of|and|or|is|was|be|to)$/.test(mod) || /['’]$/.test(mod)) return;
      if (mod && /s$/.test(mod) && !/(ss|us|is)$/.test(mod)) return; // "the sales results" etc.: leave the harder cases alone
      if (/^(of|in|on|at|for|with|by|from|about|between|among)$/i.test(prevWord(text, i))) return;
      if (/['’]s$/.test(m[3])) return;
      const v = m[4], lv = v.toLowerCase().replace('’', "'");
      const rep = { is: 'are', was: 'were', has: 'have', does: 'do', "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't", "doesn't": "don't" }[lv];
      const s = i + m[0].length - v.length;
      add({ start: s, end: s + v.length, category: 'grammar', sub: 'Subject-verb agreement', rule: 'sva-tricky', title: `Use "${rep}"`, message: `The subject "${m[3]}" is plural, so the verb should be "${rep}".`, replacements: [keepApos(v, matchCase(v, rep))] });
    });
    each(/\b(people|children|men|women|police)\s+(is|was|has|isn['’]t|wasn['’]t|hasn['’]t)\b/gi, (m, i) => {
      if (/['’]s$/.test(m[1])) return;
      verbFix(m, i, m[2], PLUR, 'Use a plural verb', `"${m[1]}" is plural.`);
    });
    // pronoun case in compounds and "us/we + noun"
    each(/\b(Us)\s+(students|kids|guys|people|women|men|employees|members|Americans|teachers|parents|players|fans|girls|boys|workers|developers|nurses|engineers)\b/g, (m, i) => {
      if (!isSentenceStart(i) && !/^(and|but|because|when|if|that)$/.test(prevWord(text, i))) return;
      add({ start: i, end: i + 2, category: 'grammar', sub: 'Pronouns', rule: 'pronoun-case', title: 'Use "We" as a subject', message: `"${m[2]}" is the subject here, so use the subject pronoun "We".`, replacements: ['We'] });
    });
    each(/\b(for|to|with|about|of|from|like|between|among|against)\s+(we)\s+(students|kids|guys|people|women|men|employees|members|teachers|parents|players|fans|workers)\b/gi, (m, i) => { const s = i + m[1].length + 1; add({ start: s, end: s + 2, category: 'grammar', sub: 'Pronouns', rule: 'pronoun-case', title: 'Use "us" after a preposition', message: `After "${m[1]}", use the object pronoun "us".`, replacements: ['us'] }); });
    each(/\b(between|for|with|from|about|against|without|behind|among|except|beside|near)\s+(he|she|they|we)\s+(and|or)\s+/gi, (m, i) => { const s = i + m[1].length + 1; add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Pronouns', rule: 'pronoun-case', title: 'Use the object pronoun', message: `After "${m[1]}", use the object form "${M.SUBJ_TO_OBJ[m[2].toLowerCase()]}".`, replacements: [M.SUBJ_TO_OBJ[m[2].toLowerCase()]] }); });
    each(/\b(between|for|with|from|about|against|without|among|except|to)\s+([A-Z][a-z]+|you|him|her|them|us|me)\s+and\s+(he|she|they|we)\b/g, (m, i) => {
      if (/^to$/.test(m[1]) && !/^(you|him|her|them|us|me)$/.test(m[2])) return;
      const s = i + m[0].length - m[3].length;
      add({ start: s, end: s + m[3].length, category: 'grammar', sub: 'Pronouns', rule: 'pronoun-case', title: 'Use the object pronoun', message: `Both people are objects of "${m[1]}", so use "${M.SUBJ_TO_OBJ[m[3]]}".`, replacements: [M.SUBJ_TO_OBJ[m[3]]] });
    });
    each(new RegExp('\\b(' + D.personNouns.join('|') + ')\\s+(that)\\s+(?=(?:is|are|was|were|has|have|had|will|can|could|would|should|don\'t|doesn\'t|didn\'t|work|works|worked|live|lives|lived|need|needs|needed|want|wants|wanted|use|uses|used|love|loves|like|likes|know|knows|make|makes|made|come|came|help|helps|helped|attend|attended|apply|applied|signed|joined|bought)\\b)', 'gi'), (m, i) => {
      if (/^(so|such)$/.test(prevWord(text, i))) return;
      const s = i + m[1].length + 1;
      add({ start: s, end: s + 4, category: 'grammar', sub: 'Pronouns', rule: 'who-that', title: 'Use "who" for people', message: `When referring to people ("${m[1]}"), "who" is preferred over "that".`, replacements: [matchCase(m[2], 'who')] });
    });

    // ===================== GRAMMAR: tense consistency =====================
    const third2base = {};
    keysOf(D.baseToThird).forEach((b) => (third2base[D.baseToThird[b]] = b));
    const PRESENT = altern([...keysOf(D.baseToThird), ...Object.keys(third2base)]);
    const PASTS = altern(Object.keys(D.pastToBase).filter((p) => D.pastToBase[p]));
    // within one sentence: "I went to the store and buy milk"
    each(new RegExp('\\b(I|we|he|she|they|you|[A-Z][a-z]+)\\s+(' + PASTS + ')\\b([^.;:!?,"“”]{0,60}?)\\band\\s+(' + PRESENT + ')\\b', 'g'), (m, i) => {
      if (/\b(I|we|he|she|they|you|it|will|can|could|would|should|must|might|n't|not|that|who|which|always|usually|now)\b/i.test(m[3])) return;
      if (/\bto\s+(?!(?:the|a|an|my|your|his|her|our|their|its|this|that|these|those|school|work|bed|town|church|class|lunch|dinner)\b)[a-z]/i.test(m[3])) return;
      if (/^(The|A|An|This|That|There|It|In|On|At|When|If|And|But|So)$/.test(m[1])) return;
      const v = m[4], base = third2base[v] || v;
      const past = M.pastOf(base);
      const s = i + m[0].length - v.length;
      add({ start: s, end: s + v.length, category: 'grammar', sub: 'Tense consistency', rule: 'tense-shift', title: 'Keep the tense consistent', message: `"${m[2]}" is past tense, so the verb it's paired with should be too: "${past}".`, replacements: [past] });
    });
    const thirdToBase = (w) => {
      w = w.toLowerCase();
      if (third2base[w]) return third2base[w];
      if (/(ss|us|is|ous)$/.test(w) || w.length < 4) return null;
      const cands = /ies$/.test(w) ? [w.slice(0, -3) + 'y'] : /(ch|sh|x|z|o)es$/.test(w) ? [w.slice(0, -2)] : [w.slice(0, -1)];
      const b = cands.find((c) => M.thirdPerson(c) === w);
      return b || null;
    };
    each(/\b(he|she|it|[A-Z][a-z]+)\s+([a-z]+s)\b([^.;:!?,"“”]{0,60}?)\band\s+([a-z]+ed|[a-z]+)\b(?=\s+(?:inside|outside|out|home|away|back|up|down|off|over|into|onto|to|the|a|an|his|her|their|its|my|our|around|through|across|in|on|at)\b)/g, (m, i) => {
      if (/\b(I|we|he|she|they|you|it|to|will|can|could|would|should|had|has|have|was|were|n't|not|that|who|which|yesterday|ago)\b/i.test(m[3])) return;
      if (/^(The|A|An|This|That|There|It|In|On|At|When|If|And|But|So|Is|As|Was|Has|Does)$/.test(m[1])) return;
      if (/^(is|has|does|was|always|sometimes|perhaps|maybe|this|thus|news|series|always)$/i.test(m[2])) return;
      const pres = thirdToBase(m[2]);
      if (!pres) return;
      const v = m[4], lv = v.toLowerCase();
      let base = D.pastToBase[lv];
      if (!base && /ed$/.test(lv) && !D.statePastParticiples.has(lv) && !D.feelingAdj[lv.replace(/ed$/, 'ing')]) base = M.toBase(lv);
      if (!base || base === lv) return;
      const third = M.thirdPerson(base);
      const s = i + m[0].length - v.length;
      add({ start: s, end: s + v.length, category: 'grammar', sub: 'Tense consistency', rule: 'tense-shift', title: 'Keep the tense consistent', message: `"${m[2]}" is present tense, so the verb it's paired with should be too: "${third}".`, replacements: [third] });
    });
    // across a paragraph: narration in the past with a stray present-tense verb
    {
      const paras = [];
      let p0 = 0;
      text.replace(/\n\s*\n|\n/g, (mm, idx) => { paras.push([p0, idx]); p0 = idx + mm.length; return mm; });
      paras.push([p0, text.length]);
      const PRES_RE = /^(am|is|are|has|have|do|does|go|goes|say|says|see|sees|come|comes|take|takes|make|makes|get|gets|walk|walks|run|runs|look|looks|tell|tells|ask|asks|want|wants|feel|feels|think|thinks|try|tries|leave|leaves|turn|turns|open|opens|start|starts|decide|decides|realize|realizes|notice|notices|hear|hears|find|finds|call|calls|grab|grabs|sit|sits|stand|stands)$/;
      for (const [a, b] of paras) {
        const ss = sentences.filter((s) => s.start >= a && s.end <= b + 1);
        if (ss.length < 4) continue;
        const cls = ss.map((s) => {
          if (/["“”]/.test(s.text)) return null;
          if (/\b(always|usually|often|every|generally|now|today|currently|nowadays|these days|still|tend)\b/i.test(s.text)) return null;
          const m = /(?:^|[\s,])(I|we|he|she|they)\s+(?:(?:also|then|just|really|still|finally|suddenly|quickly|slowly|immediately|quietly)\s+)?([a-z']+)\b/.exec(s.text);
          if (!m) return null;
          const v = m[2].toLowerCase();
          if (/^(was|were|had|did|could|would)$/.test(v) || D.pastToBase[v] || (/ed$/.test(v) && v.length > 4)) return { kind: 'past' };
          if (PRES_RE.test(v)) return { kind: 'pres', verb: m[2], at: s.start + m.index + m[0].length - m[2].length, subj: m[1] };
          return null;
        });
        const past = cls.filter((x) => x && x.kind === 'past').length;
        const pres = cls.filter((x) => x && x.kind === 'pres');
        if (past < 3 || !pres.length || past < pres.length * 3) continue;
        for (const p of pres) {
          const v = p.verb.toLowerCase();
          const map = { am: 'was', is: 'was', are: 'were', has: 'had', have: 'had', do: 'did', does: 'did' };
          const rep = map[v] || M.pastOf(third2base[v] || v);
          add({ start: p.at, end: p.at + p.verb.length, category: 'grammar', sub: 'Tense consistency', rule: 'tense-paragraph', title: 'Tense shift in the narrative', message: `The rest of this paragraph is told in the past tense, but "${p.subj} ${p.verb}" switches to the present. Keep the narration in one tense.`, replacements: [rep] });
        }
      }
    }
    // generic "didn't + -ed" -> base form
    each(/\b(did|didn['’]t|did not|does|doesn['’]t|does not|don['’]t|do not)\s+(?:(?:not|never|really|even|just|also)\s+)?([a-z]{3,}ed)\b/gi, (m, i) => {
      const w = m[2];
      if (D.statePastParticiples.has(w.toLowerCase()) && /^(did|does)$/i.test(m[1])) return;
      if (/^(need|seed|feed|bed|red|shed|speed|breed|proceed|exceed|succeed|embed|hundred)$/i.test(w)) return;
      const base = M.toBase(w);
      if (base === w.toLowerCase()) return;
      const s = i + m[0].length - w.length;
      add({ start: s, end: s + w.length, category: 'grammar', sub: 'Verb tenses', rule: 'base-form', title: 'Use the base form of the verb', message: `After "${m[1]}", use the base form "${base}". The tense is already carried by "${m[1]}".`, replacements: [base] });
    });

    // ===================== SPELLING: consistency across the draft =====================
    {
      const ws = wordsIn(text);
      const us = [], uk = [];
      ws.forEach((w) => { if (D.usToUk[w.lw]) us.push(w); else if (D.ukToUs[w.lw]) uk.push(w); });
      let target = opts.dialect === 'us' || opts.dialect === 'uk' ? opts.dialect : null;
      if (!target && us.length && uk.length) target = us.length >= uk.length ? 'us' : 'uk';
      if (target) {
        const wrong = target === 'us' ? uk : us;
        const map = target === 'us' ? D.ukToUs : D.usToUk;
        const example = (target === 'us' ? us : uk)[0];
        for (const w of wrong) {
          if (dictHas(w.lw)) continue;
          const rep = matchCase(w.w, map[w.lw]);
          const why = opts.dialect === target ? `Your English variant is set to ${target === 'us' ? 'American' : 'British'} English.` : `Most of this draft uses ${target === 'us' ? 'American' : 'British'} spelling${example ? ` (e.g. "${example.w}")` : ''}. Keep it consistent.`;
          add({ start: w.start, end: w.end, category: 'spelling', sub: 'Consistency', rule: 'dialect-consistency', title: `Use ${target === 'us' ? 'American' : 'British'} spelling`, message: why, replacements: [rep] });
        }
      }
      for (const group of D.termVariants) {
        const counts = new Map(), hits = [];
        group.forEach((v) => {
          const re = new RegExp('(?<![\\w-])' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])', 'g');
          let mm;
          while ((mm = re.exec(text))) {
            let key = v;
            if (isSentenceStart(mm.index) && /^[A-Z]/.test(v)) { const low = lower1(v); if (group.includes(low)) key = low; }
            hits.push({ start: mm.index, end: mm.index + v.length, key, raw: v });
            counts.set(key, (counts.get(key) || 0) + 1);
          }
        });
        if (counts.size < 2) continue;
        let best = null;
        for (const [k, n] of counts) if (!best || n > counts.get(best) || (n === counts.get(best) && hits.find((h) => h.key === k).start < hits.find((h) => h.key === best).start)) best = k;
        for (const h of hits) {
          if (h.key === best) continue;
          const rep = isSentenceStart(h.start) ? cap(best) : best;
          add({ start: h.start, end: h.end, category: 'spelling', sub: 'Consistency', rule: 'term-consistency', title: `Write "${best}" consistently`, message: `This draft uses "${best}" ${counts.get(best)}× and "${h.key}" ${counts.get(h.key)}×. Pick one form and use it throughout.`, replacements: [rep] });
        }
      }
    }
    function dictHas(w) { return c.dict && c.dict.has(w); }

    // ===================== ENGAGEMENT: natural phrasing (fluency) =====================
    phraseRule(Object.fromEntries(Object.entries(D.collocations).map(([k, v]) => [k, v.rep])), { category: 'engagement', sub: 'Natural phrasing', rule: 'collocation', title: 'Use the natural word pairing', message: (w, r) => { const e = D.collocations[w.toLowerCase()]; return `Native speakers say "${r[0]}". ${e ? e.why : ''}`; } });
    phraseRule(D.fluencyPhrases, { category: 'engagement', sub: 'Natural phrasing', rule: 'fluency', title: 'More natural phrasing', message: (w, r) => `"${r[0]}" is the standard way to say "${w}".` });
    each(new RegExp('\\b(I am|I\'m|I’m|I was|we are|we\'re|we were|I feel|I felt|we feel|we felt|I got|I get|I became|he felt|she felt|they felt|he got|she got|they got)\\s+(?:(?:so|very|really|quite|extremely|a bit|a little)\\s+)?(' + Object.keys(D.feelingAdj).join('|') + ')\\b', 'gi'), (m, i) => {
      const w = m[2], s = i + m[0].length - w.length;
      add({ start: s, end: s + w.length, category: 'engagement', sub: 'Natural phrasing', rule: 'ed-ing-adjective', title: `Use "${D.feelingAdj[w.toLowerCase()]}" for how you feel`, message: `"-ed" adjectives describe how someone feels ("I'm bored"); "-ing" adjectives describe what causes it ("the movie is boring").`, replacements: [D.feelingAdj[w.toLowerCase()]] });
    });
    each(/\b(he|she|they|it)\s+(?:is|was|are|were)\s+(interesting|exciting|boring|confusing)\s+(in|about|with|by)\b/gi, (m, i) => { const s = i + m[0].length - m[3].length - m[2].length - 1; add({ start: s, end: s + m[2].length, category: 'engagement', sub: 'Natural phrasing', rule: 'ed-ing-adjective', title: 'Use the "-ed" adjective', message: '"-ed" adjectives describe how someone feels about something.', replacements: [D.feelingAdj[m[2].toLowerCase()]] }); });
    const TOV = altern(D.toInfinitiveVerbs);
    each(new RegExp("\\b(would like|['’]d like)\\s+(" + TOV + ')\\b', 'gi'), (m, i) => { const s = i + m[0].length - m[2].length; add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Verbs', rule: 'would-like-to', title: 'Add "to"', message: '"Would like" is followed by "to" + verb.', replacements: ['to ' + m[2]] }); });
    each(new RegExp('\\b(look|looks|looking|looked)\\s+forward\\s+to\\s+(' + TOV + '|hear|receive|speak|work|meet|see)\\b(?!ing)', 'gi'), (m, i) => { const s = i + m[0].length - m[2].length; add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Verbs', rule: 'look-forward-ing', title: 'Use the -ing form', message: 'In "look forward to", "to" is a preposition, so it takes an -ing verb.', replacements: [M.ingOf(m[2].toLowerCase())] }); });
    each(/\b(must|can|could|should|might|will|would|may)\s+(to)\s+([a-z]+)\b/gi, (m, i) => {
      if (/^(the|a|his|her|their|our|my|free|good|ill|own|strong|political)$/i.test(prevWord(text, i))) return;
      if (/^(the|a|an|my|your|his|her|our|their|this|that|these|those|its|me|him|us|them|you|it|be)$/i.test(m[3]) && m[3].toLowerCase() !== 'be') return;
      const s = i + m[1].length;
      add({ start: s, end: s + 3, fixStart: s, fixEnd: s + 3, category: 'grammar', sub: 'Verbs', rule: 'modal-to', title: `Remove "to" after "${m[1]}"`, message: `Modal verbs like "${m[1]}" are followed directly by the base verb.`, replacements: [''] });
    });
    each(/\b(let|lets|make|makes|made|making)\s+(me|him|her|us|them|you)\s+(to)\s+([a-z]+)\b/gi, (m, i) => {
      if (/^(the|a|an|my|your|his|her|our|their|this|that|these|those|its|school|work|bed|town|church|class|time|bed|safety|shore|top|end)$/i.test(m[4])) return;
      if (/^(lunch|dinner|breakfast)$/i.test(m[4])) return;
      const s = i + m[1].length + 1 + m[2].length;
      add({ start: s, end: s + 3, category: 'grammar', sub: 'Verbs', rule: 'let-make-to', title: `Remove "to"`, message: `"${m[1]} ${m[2]}" is followed by the base verb without "to".`, replacements: [''] });
    });
    each(/\b(suggest|suggests|suggested|recommend|recommends|recommended)\s+(me|him|her|us|them|you)\s+to\s+([a-z]+)\b/gi, (m, i) => {
      const subj = M.OBJ_TO_SUBJ[m[2].toLowerCase()] || m[2];
      const s = i + m[1].length + 1;
      add({ start: s, end: i + m[0].length, category: 'engagement', sub: 'Natural phrasing', rule: 'suggest-that', title: `Use "${m[1]} that…"`, message: `"${m[1]}" isn't followed by a person + "to". Use "${m[1]} that ${subj} ${m[3]}" or "${m[1]} ${M.ingOf(m[3])}".`, replacements: [`that ${subj} ${m[3]}`, M.ingOf(m[3].toLowerCase())] });
    });
    each(/\bsince\s+((?:\d+|two|three|four|five|six|seven|eight|nine|ten|a few|several|many)\s+(?:years?|months?|weeks?|days?|hours?|minutes?))\b(?!\s+ago)/gi, (m, i) => add({ start: i, end: i + 5, category: 'grammar', sub: 'Prepositions', rule: 'since-for', title: 'Use "for" with a length of time', message: '"Since" needs a starting point (since 2019); use "for" with a duration (for three years).', replacements: [matchCase(m[0].slice(0, 5), 'for')] }));
    each(/\b(I|he|she|you|we|they)\s+(have|has)\s+(\d{1,2})\s+years\b(?!\s+(?:of|old|experience|ago|in|at|to|since|left|now|working|teaching))/gi, (m, i) => { const be = { i: 'am', he: 'is', she: 'is' }[m[1].toLowerCase()] || 'are'; add({ start: i, end: i + m[0].length, category: 'engagement', sub: 'Natural phrasing', rule: 'age-have', title: 'Say your age with "be"', message: 'English uses "be" for age: "I am 20 years old".', replacements: [`${m[1]} ${be} ${m[3]} years old`] }); });
    each(/\b(like|love|enjoy|liked|loved|enjoyed|hate|hated)\s+very\s+much\s+([a-z][a-z' ]{1,30}?)(?=\s*[.!?,;]|$)/gi, (m, i) => add({ start: i, end: i + m[0].length, category: 'engagement', sub: 'Natural phrasing', rule: 'very-much-order', title: 'Put "very much" at the end', message: '"Very much" comes after the object: "I like pizza very much".', replacements: [`${m[1]} ${m[2]} very much`] }));
    each(/\b(know|tell me|tell us|wonder|understand|explain|remember|ask|knew|forgot|see)\s+(where|what|when|why|how|who)\s+(is|are|was|were)\s+((?:the|my|your|his|her|our|their|this|that)\s+[a-z]+|it|he|she|they|you|we|I)(?=\s*[?.,!]|\s*$)/gi, (m, i) => {
      const s = i + m[1].length + 1;
      add({ start: s, end: i + m[0].length, category: 'grammar', sub: 'Word order', rule: 'embedded-question', title: 'Use statement word order', message: 'Inside a longer sentence, a question uses statement order: "Do you know where the station is?"', replacements: [`${m[2]} ${m[4]} ${m[3]}`] });
    });
    each(new RegExp('\\b(an?)\\s+(' + D.uncountables.join('|') + ')\\b(?=\\s*(?:[.,;:!?]|$|about\\b|on\\b|from\\b|for\\b|of\\b|and\\b|to\\b|is\\b|was\\b|that\\b|which\\b|in\\b|at\\b|regarding\\b))', 'gi'), (m, i) => add({ start: i, end: i + m[0].length, category: 'grammar', sub: 'Determiners', rule: 'article-uncountable', title: `"${m[2]}" is uncountable`, message: `"${m[2]}" can't take "a/an". Drop the article or use "a piece of ${m[2]}".`, replacements: [matchCase(m[1], m[2]), matchCase(m[1], 'a piece of ' + m[2])] }));
    each(/\b(in|at)\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\b/g, (m, i) => add({ start: i, end: i + m[1].length, category: 'grammar', sub: 'Prepositions', rule: 'prep-time', title: 'Use "on" with days', message: 'Use "on" with days of the week (on Monday).', replacements: [matchCase(m[1], 'on')] }));
    each(/\b(on)\s+((?:19|20)\d\d|January|February|April|June|July|September|October|November|December|summer|winter|spring|autumn)\b(?!\s+\d)(?!\s+of\b)/g, (m, i) => add({ start: i, end: i + 2, category: 'grammar', sub: 'Prepositions', rule: 'prep-time', title: 'Use "in" with months, years and seasons', message: 'Use "in" with months, years and seasons (in June, in 2020). Use "on" only with a specific date.', replacements: ['in'] }));

    // ===================== ENGAGEMENT: vocabulary variety, rhythm, vivid verbs =====================
    {
      const ws = wordsIn(text);
      const n = ws.length;
      const byWord = new Map();
      ws.forEach((w) => { if (D.thesaurus[w.lw] && !D.stopwords.has(w.lw)) { if (!byWord.has(w.lw)) byWord.set(w.lw, []); byWord.get(w.lw).push(w); } });
      for (const [lw, list] of byWord) {
        if (list.length < 4 || list.length / Math.max(n, 1) < 0.008) continue;
        list.slice(2).forEach((w) => add({ start: w.start, end: w.end, category: 'engagement', sub: 'Vocabulary', rule: 'overused-word', title: `"${w.w}" is overused`, message: `You've used "${lw}" ${list.length} times in this draft. Swapping in a more specific word keeps readers engaged.`, replacements: D.thesaurus[lw].map((r) => matchCase(w.w, r)) }));
      }
    }
    if (domain !== 'creative') {
      for (let k = 1; k < sentences.length; k++) {
        const a = sentences[k - 1], b = sentences[k], c3 = sentences[k + 1];
        const wa = wordsIn(a.text), wb = wordsIn(b.text);
        const short = (s, w) => s && w.length && w.length <= 7 && s.terminator === '.';
        if (!short(a, wa) || !short(b, wb) || !(c3 ? wordsIn(c3.text).length <= 9 : k >= 2 && wordsIn(sentences[k - 2].text).length <= 9)) continue;
        if (/\n/.test(text.slice(a.end, b.start)) || (k >= 2 && issuesHave('choppy', sentences[k - 1].start))) continue;
        const sa = wa[0].w, sb = wb[0].w;
        let fixEnd, rep;
        if (PRON_SUBJ.test(sa) && sa.toLowerCase() === sb.toLowerCase() && wb[1] && verbSet.has(wb[1].lw)) {
          fixEnd = b.start + sb.length + 1; rep = ' and ';
        } else {
          fixEnd = b.start + sb.length; rep = ', and ' + (sb === 'I' || (/^[A-Z]/.test(sb) && !/^(The|A|An|This|That|It|We|They|He|She|You|There|My|Our|His|Her|Their|Its)$/.test(sb)) ? sb : lower1(sb));
        }
        add({ start: a.start, end: b.end - 1, fixStart: a.end - 1, fixEnd, wide: true, ctxStart: a.start, ctxEnd: b.end, category: 'engagement', sub: 'Sentence variety', rule: 'choppy', title: 'Combine these short sentences', message: 'Several very short sentences in a row sound choppy. Combining two of them improves the rhythm.', replacements: [rep] });
        k++;
      }
      for (let k = 2; k < sentences.length; k++) {
        const fa = wordsIn(sentences[k - 2].text)[0], fb = wordsIn(sentences[k - 1].text)[0], fc = wordsIn(sentences[k].text, sentences[k].start)[0];
        if (!fa || !fb || !fc || !(fa.lw === fb.lw && fb.lw === fc.lw)) continue;
        if (issuesHave('choppy', sentences[k - 1].start) || issuesHave('choppy', sentences[k - 2].start)) continue;
        const sn = sentences[k], prev = sentences[k - 1];
        const wc = wordsIn(sn.text);
        const reps = [];
        if (PRON_SUBJ.test(fc.w) && wc[1] && verbSet.has(wc[1].lw) && wordsIn(prev.text).length + wc.length <= 24 && prev.terminator === '.') {
          add({ start: fc.start, end: fc.end, fixStart: prev.end - 1, fixEnd: fc.end + 1, wide: true, ctxStart: prev.start, ctxEnd: sn.end, category: 'engagement', sub: 'Sentence variety', rule: 'repetitive-openings', title: 'Vary your sentence openings', message: `Three sentences in a row start with "${fc.w}". Joining this one to the previous sentence breaks up the pattern.`, replacements: [' and '] });
          continue;
        }
        const low = fc.w === 'I' || /^[A-Z][a-z]+$/.test(fc.w) && !/^(The|A|An|This|That|It|We|They|He|She|You|There|My|Our|His|Her|Their|Its)$/.test(fc.w) ? fc.w : lower1(fc.w);
        reps.push('Also, ' + low, 'Then, ' + low, 'In addition, ' + low);
        add({ start: fc.start, end: fc.end, wide: true, ...sentCtx(sn), category: 'engagement', sub: 'Sentence variety', rule: 'repetitive-openings', title: 'Vary your sentence openings', message: `Three sentences in a row start with "${fc.w}". A transition varies the rhythm.`, replacements: reps });
      }
    }
    function issuesHave(rule, start) { return c.issues.some((x) => x.rule === rule && Math.abs(x.start - start) < 2); }
    phraseRule(D.strongVerbs, { category: 'engagement', sub: 'Vivid verbs', rule: 'strong-verb', title: 'Use a more vivid verb', message: (w, r) => `A precise verb ("${r[0]}") paints a clearer picture than "${w}".` });

    // ===================== DELIVERY: genre & audience =====================
    if (domain === 'academic') {
      phraseRule(D.academicInformal, { category: 'delivery', sub: 'Academic register', rule: 'academic-informal', title: 'Too informal for academic writing', message: (w, r) => (r[0] ? `"${w}" is conversational. "${r[0]}" suits academic writing.` : `"${w}" adds no meaning in academic writing.`) });
      phraseRule(D.academicAbsolute, { category: 'delivery', sub: 'Academic register', rule: 'academic-absolute', title: 'Qualify absolute claims', message: (w) => `"${w}" makes an absolute claim that is hard to support. A qualified word is more defensible.` });
      phraseRule(D.academicFirstPerson, { category: 'delivery', sub: 'Academic register', rule: 'academic-first-person', title: 'Avoid personal opinion markers', message: (w) => `"${w}" frames the point as personal opinion. State it directly and support it with evidence.` });
    }
    if (domain === 'business') {
      phraseRule(D.businessJargon, { category: 'delivery', sub: 'Business clarity', rule: 'business-jargon', title: 'Replace jargon or filler', message: (w, r) => (r[0] ? `"${w}" is corporate jargon or padding. "${r[0]}" is clearer.` : `"${w}" is padding. Get straight to the point.`) });
      each(/^(\s*)(Hey)\b/gm, (m, i) => { const s = i + m[1].length; add({ start: s, end: s + 3, category: 'delivery', sub: 'Business clarity', rule: 'business-greeting', title: 'Use a professional greeting', message: '"Hey" can read as too casual in business email.', replacements: ['Hi', 'Hello'] }); });
    }
    if (domain === 'academic' || domain === 'business') {
      each(/\p{Extended_Pictographic}️?/gu, (m, i) => { const o = { start: i, end: i + m[0].length, category: 'delivery', sub: 'Formatting', rule: 'emoji', title: 'Remove the emoji', message: `Emoji read as casual in ${domain} writing.`, replacements: [''] }; if (text[o.end] === ' ') o.fixEnd = o.end + 1; else if (text[i - 1] === ' ') o.fixStart = i - 1; add(o); });
    }
    // inclusive language
    {
      const map = Object.assign({}, D.inclusive);
      if (domain === 'casual' || domain === 'creative') { delete map.crazy; delete map.insane; delete map.lame; delete map['you guys']; delete map['hi guys']; delete map['hey guys']; }
      phraseRule(map, { category: 'delivery', sub: 'Inclusive language', rule: 'inclusive', title: 'Consider inclusive wording', message: (w, r) => `"${w}" can exclude or offend some readers. "${r[0]}" is a widely preferred alternative.`, skip: (m, i) => /^(crazy|insane)$/i.test(m[1]) && /^(about|for)$/.test(nextWord(text, i + m[1].length)) });
    }
    // formatting: long paragraphs, list consistency, numerals, all caps
    if (opts.multiline !== false) {
      const limit = { business: 120, casual: 150, academic: 220, creative: 250, general: 180 }[domain] || 180;
      let p0 = 0;
      const paras = [];
      text.replace(/\n/g, (mm, idx) => { paras.push([p0, idx]); p0 = idx + 1; return mm; });
      paras.push([p0, text.length]);
      for (const [a, b] of paras) {
        const ss = sentences.filter((s) => s.start >= a && s.end <= b);
        const nw = wordsIn(text.slice(a, b)).length;
        if (nw <= limit || ss.length < 4) continue;
        let acc = 0, best = null;
        for (let k = 0; k < ss.length - 1; k++) {
          acc += wordsIn(ss[k].text).length;
          const d = Math.abs(acc - nw / 2);
          if (!best || d < best.d) best = { d, k };
        }
        const s1 = ss[best.k], s2 = ss[best.k + 1];
        const fw = wordsIn(s2.text, s2.start)[0];
        add({ start: s2.start, end: fw ? fw.end : s2.start + 1, fixStart: s1.end, fixEnd: s2.start, wide: true, ctxStart: s1.start, ctxEnd: s2.end, category: 'delivery', sub: 'Formatting', rule: 'long-paragraph', title: 'Break up this paragraph', message: `This paragraph is ${nw} words long. Starting a new paragraph here makes it easier to scan.`, replacements: ['\n\n'] });
      }
      // lists
      const items = [];
      const lre = /^([ \t]*)([-*•]|\d+[.)])[ \t]+(\S.*)$/gm;
      let lm;
      while ((lm = lre.exec(text))) items.push({ start: lm.index + lm[0].length - lm[3].length, body: lm[3] });
      if (items.length >= 3) {
        const upper = items.filter((it) => /^[A-Z]/.test(it.body)).length, lowerN = items.filter((it) => /^[a-z]/.test(it.body)).length;
        if (upper && lowerN) {
          const wantUpper = upper >= lowerN;
          items.forEach((it) => {
            if (wantUpper ? /^[a-z]/.test(it.body) : /^[A-Z][a-z]/.test(it.body) && !/^I\b/.test(it.body)) add({ start: it.start, end: it.start + 1, category: 'delivery', sub: 'Formatting', rule: 'list-case', title: 'Make list items consistent', message: `Most items in this list start with a${wantUpper ? 'n uppercase' : ' lowercase'} letter.`, replacements: [wantUpper ? it.body[0].toUpperCase() : it.body[0].toLowerCase()] });
          });
        }
        const dots = items.filter((it) => /\.\s*$/.test(it.body)).length;
        if (dots && dots < items.length) {
          const wantDot = dots > items.length / 2;
          items.forEach((it) => {
            const end = it.start + it.body.replace(/\s+$/, '').length;
            if (wantDot && !/[.!?:]\s*$/.test(it.body)) add({ start: end - 1, end, category: 'delivery', sub: 'Formatting', rule: 'list-punct', title: 'End list items the same way', message: 'Most items in this list end with a period.', replacements: [text[end - 1] + '.'] });
            if (!wantDot && /\.\s*$/.test(it.body)) add({ start: end - 1, end, category: 'delivery', sub: 'Formatting', rule: 'list-punct', title: 'End list items the same way', message: 'Most items in this list have no final period.', replacements: [''] });
          });
        }
      }
    }
    if (domain !== 'casual' && domain !== 'creative') {
      sentences.forEach((sn) => {
        const m = /^(\d{1,2})\s+(?=[a-z])/.exec(sn.text);
        if (m && +m[1] <= 20 && !/^\s*\d+[.)]/.test(text.slice(text.lastIndexOf('\n', sn.start - 1) + 1, sn.start + 4))) add({ start: sn.start, end: sn.start + m[1].length, category: 'delivery', sub: 'Formatting', rule: 'numeral-start', title: 'Spell out a number that starts a sentence', message: 'Sentences shouldn\'t begin with a numeral.', replacements: [cap(D.numberWords[+m[1]])] });
      });
      each(/\b([A-Z]{2,}(?:[ \t]+[A-Z]{2,})*)\b/g, (m, i) => {
        const words = m[1].split(/\s+/);
        if (!words.some((w) => w.length >= 5) && words.length < 2) return;
        if (words.every((w) => w.length <= 5) && words.length < 2) return;
        if (/^(ASAP|FAQ|HTML|HTTP|HTTPS|JSON|NASA|NATO|UNESCO|UNICEF|COVID|USA|NYSE|NASDAQ|OPEC|SCUBA|LASER|RADAR|GAAP|IFRS)$/.test(m[1])) return;
        const ls = text.lastIndexOf('\n', i - 1) + 1, le = text.indexOf('\n', i);
        const line = text.slice(ls, le === -1 ? text.length : le).trim();
        if (line === m[1] || !/[a-z]/.test(line)) return; // a heading
        const low = m[1].toLowerCase();
        add({ start: i, end: i + m[1].length, category: 'delivery', sub: 'Formatting', rule: 'all-caps', title: 'Avoid all caps', message: 'All caps reads as shouting. Use italics or bold for emphasis instead.', replacements: [isSentenceStart(i) ? cap(low) : low] });
      });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
