/*
 * Typing creatures for the one-minute test. Original artwork drawn for TypeFast.
 * Each creature covers a speed band; accuracy adds an adjective ("a Precise Octopus").
 * All SVGs share a 160×160 canvas so they can be swapped and scaled freely.
 */
(() => {
  'use strict';
  const TF = window.TF;
  const wrap = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">${body}</svg>`;
  const eye = (x, y, r = 6, dx = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${y + 0.5}" r="${r * 0.55}" fill="#1b1d24"/><circle cx="${x + dx + r * 0.25}" cy="${y - r * 0.25}" r="${r * 0.18}" fill="#fff"/>`;
  const shadow = (y = 148, rx = 44) => `<ellipse cx="80" cy="${y}" rx="${rx}" ry="6" fill="#000" opacity=".1"/>`;

  const ART = {
    sloth: wrap(`
      <rect x="8" y="20" width="144" height="11" rx="5.5" fill="#7a5a3a"/>
      <circle cx="40" cy="18" r="5" fill="#8fbf6a"/><circle cx="122" cy="17" r="6" fill="#8fbf6a"/>
      <path d="M54 28 C48 56 50 70 60 82" stroke="#9c7656" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M106 28 C112 56 110 70 100 82" stroke="#9c7656" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M48 26 l4 -6 M54 26 l3 -7 M112 26 l-4 -6 M106 26 l-3 -7" stroke="#4a3626" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="80" cy="104" rx="42" ry="42" fill="#b08a6a"/>
      <ellipse cx="80" cy="100" rx="29" ry="23" fill="#ecd9c2"/>
      <ellipse cx="67" cy="97" rx="10" ry="6.5" fill="#5a4030" transform="rotate(-20 67 97)"/>
      <ellipse cx="93" cy="97" rx="10" ry="6.5" fill="#5a4030" transform="rotate(20 93 97)"/>
      <path d="M63 97 q4 -3 8 0 M89 97 q4 -3 8 0" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="80" cy="107" rx="5.5" ry="3.8" fill="#3b2a20"/>
      <path d="M73 114 Q80 119 87 114" stroke="#3b2a20" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <text x="118" y="62" font-family="sans-serif" font-size="13" font-weight="700" fill="#7a5a3a" opacity=".6">z</text>
      <text x="128" y="50" font-family="sans-serif" font-size="10" font-weight="700" fill="#7a5a3a" opacity=".45">z</text>`),

    tortoise: wrap(`
      ${shadow(140, 62)}
      <path d="M14 110 L2 116 L16 118Z" fill="#8bbf6a"/>
      <rect x="30" y="104" width="19" height="30" rx="8" fill="#8bbf6a"/>
      <rect x="88" y="104" width="19" height="30" rx="8" fill="#8bbf6a"/>
      <path d="M108 104 Q116 78 132 74 Q154 72 155 92 Q155 108 136 108 L112 112Z" fill="#8bbf6a"/>
      ${eye(138, 88, 5.2)}
      <path d="M136 99 Q143 103 150 98" stroke="#4d7a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="147" cy="94" r="3.4" fill="#f7a6b4" opacity=".6"/>
      <path d="M12 112 Q12 48 68 48 Q124 48 124 112Z" fill="#4f8a3c"/>
      <path d="M68 57 L88 68 L88 92 L68 103 L48 92 L48 68Z" fill="#6aa452"/>
      <path d="M24 101 L36 73 L46 92 L42 106Z" fill="#6aa452"/>
      <path d="M112 101 L100 73 L90 92 L94 106Z" fill="#6aa452"/>
      <ellipse cx="54" cy="61" rx="12" ry="5" fill="#fff" opacity=".18"/>
      <rect x="8" y="106" width="120" height="11" rx="5.5" fill="#3d6e2e"/>`),

    penguin: wrap(`
      ${shadow(147, 40)}
      <path d="M40 92 Q22 114 34 132 Q44 114 48 98Z" fill="#2b2f3a"/>
      <path d="M120 92 Q138 114 126 132 Q116 114 112 98Z" fill="#2b2f3a"/>
      <ellipse cx="80" cy="92" rx="42" ry="54" fill="#2b2f3a"/>
      <ellipse cx="80" cy="110" rx="29" ry="35" fill="#fff"/>
      <ellipse cx="65" cy="146" rx="13" ry="5" fill="#f4a233"/><ellipse cx="95" cy="146" rx="13" ry="5" fill="#f4a233"/>
      ${eye(66, 60, 6.5)}${eye(94, 60, 6.5)}
      <circle cx="58" cy="78" r="5" fill="#f7a6b4" opacity=".55"/><circle cx="102" cy="78" r="5" fill="#f7a6b4" opacity=".55"/>
      <path d="M71 72 L89 72 L80 84Z" fill="#f4a233"/>
      <path d="M56 40 Q80 30 104 40" stroke="#454b5a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>`),

    trex: wrap(`
      ${shadow(149, 52)}
      <path d="M14 122 Q36 96 64 100 L70 124 Q42 128 14 122Z" fill="#5aa85a"/>
      <path d="M54 84 l6 -11 l6 11Z M68 79 l6 -12 l6 12Z M82 77 l5 -10 l5 10Z" fill="#3f8a3f"/>
      <rect x="60" y="122" width="15" height="25" rx="6" fill="#5aa85a"/>
      <rect x="86" y="122" width="15" height="25" rx="6" fill="#5aa85a"/>
      <ellipse cx="78" cy="106" rx="35" ry="29" fill="#6cbf6a"/>
      <ellipse cx="88" cy="114" rx="20" ry="16" fill="#c9ecb4"/>
      <path d="M88 86 Q90 50 118 43 Q148 38 150 62 Q152 79 133 81 L106 85 Q102 98 92 98Z" fill="#6cbf6a"/>
      <path d="M106 84 L136 81 Q134 93 113 93 Q106 93 106 84Z" fill="#5aa85a"/>
      <path d="M111 82 L114 87 L117 82Z M119 82 L122 87 L125 82Z M127 81 L130 86 L133 81Z" fill="#fff"/>
      ${eye(126, 57, 6.5, 1.5)}
      <path d="M117 47 Q126 43 134 48" stroke="#3f8a3f" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <circle cx="145" cy="60" r="2" fill="#3d7a3d"/>
      <path d="M104 101 q11 1 13 10" stroke="#5aa85a" stroke-width="6.5" fill="none" stroke-linecap="round"/>
      <path d="M116 111 l3 3 M117 108 l4 1" stroke="#3f8a3f" stroke-width="2" stroke-linecap="round"/>`),

    octopus: wrap(`
      <g stroke="#9b6bdf" stroke-width="11" fill="none" stroke-linecap="round">
        <path d="M50 84 Q28 96 22 122"/><path d="M58 91 Q44 110 40 138"/>
        <path d="M68 94 Q62 118 62 146"/><path d="M77 95 Q78 122 74 148"/>
        <path d="M84 95 Q82 122 88 148"/><path d="M92 94 Q98 118 98 146"/>
        <path d="M102 91 Q116 110 120 138"/><path d="M110 84 Q132 96 138 122"/>
      </g>
      <g font-family="sans-serif" font-size="9" font-weight="700" fill="#5b3a99" text-anchor="middle">
        <rect x="12" y="118" width="20" height="17" rx="4" fill="#fff" stroke="#d6c5f3" stroke-width="2"/><text x="22" y="130">T</text>
        <rect x="52" y="140" width="20" height="17" rx="4" fill="#fff" stroke="#d6c5f3" stroke-width="2"/><text x="62" y="152">Y</text>
        <rect x="88" y="140" width="20" height="17" rx="4" fill="#fff" stroke="#d6c5f3" stroke-width="2"/><text x="98" y="152">P</text>
        <rect x="128" y="118" width="20" height="17" rx="4" fill="#fff" stroke="#d6c5f3" stroke-width="2"/><text x="138" y="130">E</text>
      </g>
      <path d="M38 80 Q38 24 80 24 Q122 24 122 80 Q122 98 80 98 Q38 98 38 80Z" fill="#9b6bdf"/>
      <ellipse cx="62" cy="40" rx="11" ry="6" fill="#fff" opacity=".25"/>
      ${eye(65, 62, 9, 1.5)}${eye(95, 62, 9, 1.5)}
      <circle cx="54" cy="78" r="5" fill="#f7a6c8" opacity=".6"/><circle cx="106" cy="78" r="5" fill="#f7a6c8" opacity=".6"/>
      <path d="M72 80 Q80 87 88 80" stroke="#5b3a99" stroke-width="2.6" fill="none" stroke-linecap="round"/>`),

    hummingbird: wrap(`
      <path d="M8 66 h22 M2 82 h18 M12 132 h22" stroke="#2bb5a0" stroke-width="3" stroke-linecap="round" opacity=".45"/>
      <ellipse cx="76" cy="58" rx="16" ry="42" fill="#8fe3d6" opacity=".35" transform="rotate(-8 76 58)"/>
      <path d="M54 100 L20 126 L30 102 L16 94Z" fill="#1f8f7e"/>
      <path d="M48 96 Q58 64 94 66 Q120 68 122 92 Q118 118 84 120 Q58 120 48 96Z" fill="#2bb5a0"/>
      <ellipse cx="84" cy="107" rx="22" ry="9" fill="#bff0e7" opacity=".7"/>
      <ellipse cx="78" cy="60" rx="15" ry="40" fill="#8fe3d6" opacity=".6" transform="rotate(-30 78 60)"/>
      <circle cx="113" cy="76" r="17" fill="#2bb5a0"/>
      <path d="M100 88 Q112 98 124 88 Q120 104 104 102Z" fill="#e8476a"/>
      <path d="M128 73 L158 66 L129 80Z" fill="#3b3b3b"/>
      ${eye(117, 71, 4.6)}
      <circle cx="142" cy="38" r="9" fill="#f7a6c8"/><circle cx="142" cy="38" r="4" fill="#ffd66b"/>
      <path d="M142 47 Q140 60 146 72" stroke="#6aa452" stroke-width="3" fill="none" stroke-linecap="round"/>`),

    cheetah: wrap(`
      <circle cx="44" cy="44" r="15" fill="#e09d2c"/><circle cx="116" cy="44" r="15" fill="#e09d2c"/>
      <circle cx="44" cy="45" r="7" fill="#3b2a1a"/><circle cx="116" cy="45" r="7" fill="#3b2a1a"/>
      <ellipse cx="80" cy="86" rx="52" ry="48" fill="#f2b544"/>
      <g fill="#a8691f"><circle cx="68" cy="52" r="3.4"/><circle cx="82" cy="47" r="3"/><circle cx="95" cy="55" r="3.4"/><circle cx="40" cy="90" r="3.4"/><circle cx="120" cy="90" r="3.4"/><circle cx="44" cy="106" r="3"/><circle cx="116" cy="106" r="3"/><circle cx="58" cy="60" r="2.6"/><circle cx="104" cy="64" r="2.6"/></g>
      <ellipse cx="80" cy="108" rx="25" ry="19" fill="#fff4dc"/>
      ${eye(62, 78, 7.5, 1)}${eye(98, 78, 7.5, -1)}
      <path d="M58 87 Q60 100 70 110" stroke="#2a1d12" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M102 87 Q100 100 90 110" stroke="#2a1d12" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M72 99 L88 99 L80 107Z" fill="#2a1d12"/>
      <path d="M80 107 v5 M80 112 q-6 4 -10 0 M80 112 q6 4 10 0" stroke="#2a1d12" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M140 120 h16 M136 132 h12" stroke="#f2b544" stroke-width="3.5" stroke-linecap="round" opacity=".6"/>`),

    falcon: wrap(`
      <path d="M36 150 Q34 112 80 106 Q126 112 124 150Z" fill="#f1ead8"/>
      <path d="M62 126 l6 5 l6 -5 M86 126 l6 5 l6 -5 M74 140 l6 5 l6 -5" stroke="#8a95a8" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="80" cy="74" r="48" fill="#5a6f8f"/>
      <ellipse cx="80" cy="96" rx="30" ry="24" fill="#f1ead8"/>
      <path d="M58 72 Q53 94 64 110" stroke="#2e3a4f" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M102 72 Q107 94 96 110" stroke="#2e3a4f" stroke-width="9" fill="none" stroke-linecap="round"/>
      <circle cx="64" cy="64" r="10" fill="#f6c945"/><circle cx="96" cy="64" r="10" fill="#f6c945"/>
      <circle cx="65" cy="64" r="6" fill="#1b1d24"/><circle cx="95" cy="64" r="6" fill="#1b1d24"/>
      <circle cx="67" cy="62" r="1.8" fill="#fff"/><circle cx="97" cy="62" r="1.8" fill="#fff"/>
      <path d="M50 52 L72 56 M110 52 L88 56" stroke="#2e3a4f" stroke-width="4" stroke-linecap="round"/>
      <path d="M71 78 Q80 72 89 78 Q89 93 80 100 Q75 92 71 78Z" fill="#f6c945"/>
      <path d="M80 100 Q85 94 86 88" stroke="#2e3a4f" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M4 40 h20 M10 54 h14" stroke="#5a6f8f" stroke-width="3" stroke-linecap="round" opacity=".45"/>`),

    dragon: wrap(`
      <path d="M50 46 L38 10 L64 38Z" fill="#f3d27a"/><path d="M110 46 L122 10 L96 38Z" fill="#f3d27a"/>
      <path d="M32 70 L10 58 L32 92Z" fill="#c4432f"/><path d="M128 70 L150 58 L128 92Z" fill="#c4432f"/>
      <path d="M28 80 Q28 34 80 34 Q132 34 132 80 Q132 122 80 126 Q28 122 28 80Z" fill="#e2553f"/>
      <path d="M66 44 q6 -5 12 0 M84 44 q6 -5 12 0 M75 52 q5 -4 10 0" stroke="#c4432f" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M66 120 Q58 134 70 150 Q74 138 80 144 Q86 134 92 150 Q102 134 94 120Z" fill="#ffb547"/>
      <path d="M74 122 Q72 134 78 142 Q82 134 86 140 Q89 130 86 122Z" fill="#ffe08a"/>
      <ellipse cx="80" cy="102" rx="31" ry="20" fill="#f07a5f"/>
      <ellipse cx="70" cy="98" rx="3.2" ry="4.5" fill="#8a2a1e"/><ellipse cx="90" cy="98" rx="3.2" ry="4.5" fill="#8a2a1e"/>
      <ellipse cx="59" cy="70" rx="9.5" ry="10.5" fill="#fff7d6"/><ellipse cx="101" cy="70" rx="9.5" ry="10.5" fill="#fff7d6"/>
      <ellipse cx="60" cy="71" rx="2.8" ry="7.5" fill="#1b1d24"/><ellipse cx="100" cy="71" rx="2.8" ry="7.5" fill="#1b1d24"/>
      <path d="M46 56 L70 62 M114 56 L90 62" stroke="#a63626" stroke-width="5" stroke-linecap="round"/>
      <path d="M60 112 Q80 121 100 112" stroke="#8a2a1e" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M66 112 l3 5 l3 -4 M88 113 l3 4 l3 -5" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`)
  };

  TF.CREATURES = [
    { id: 'sloth', name: 'Sloth', min: 0, color: '#b08a6a', line: 'Unhurried and unbothered. Every key gets your full attention.' },
    { id: 'tortoise', name: 'Tortoise', min: 20, color: '#5f9a4a', line: 'Slow and steady, and you always finish the race.' },
    { id: 'penguin', name: 'Penguin', min: 30, color: '#3f4656', line: 'A confident waddle across the keys. Right around the average typist.' },
    { id: 'trex', name: 'T-Rex', min: 40, color: '#4fa64f', line: 'Big energy, short arms. You hit the keys like you mean it.' },
    { id: 'octopus', name: 'Octopus', min: 52, color: '#8a5ad6', line: 'Eight arms on the keyboard. You are faster than most people.' },
    { id: 'hummingbird', name: 'Hummingbird', min: 65, color: '#1fa38f', line: 'Wings a blur. This is professional-typist territory.' },
    { id: 'cheetah', name: 'Cheetah', min: 80, color: '#e0a030', line: 'Built for speed. Very few people can keep pace with you.' },
    { id: 'falcon', name: 'Falcon', min: 100, color: '#4d6385', line: 'Diving at full speed. You are in the top tier of typists.' },
    { id: 'dragon', name: 'Dragon', min: 120, color: '#d9483a', line: 'Legendary. Your keyboard may need a fire extinguisher.' }
  ].map(c => ({ ...c, svg: ART[c.id] }));

  TF.TRACK_MAX = 140;

  TF.creatureFor = wpm => {
    let c = TF.CREATURES[0];
    for (const x of TF.CREATURES) if (wpm >= x.min) c = x;
    return c;
  };
  TF.nextCreature = c => TF.CREATURES[TF.CREATURES.indexOf(c) + 1] || null;

  /** Accuracy flavours the creature: a Precise Octopus, a Wild Cheetah. */
  TF.accuracyWord = acc => acc >= 98 ? { word: 'Precise', line: 'Barely a typo in sight.' }
    : acc >= 94 ? { word: '', line: '' }
      : acc >= 88 ? { word: 'Wild', line: 'Quick, but a few keys went astray.' }
        : { word: 'Chaotic', line: 'Speed first, spelling later. Ease off slightly and your score will jump.' };

  TF.creatureTitle = (wpm, acc) => {
    const c = TF.creatureFor(wpm);
    const a = TF.accuracyWord(acc);
    const phrase = (a.word ? a.word + ' ' : '') + c.name;
    return { c, a, phrase, article: /^[aeiou]/i.test(phrase) ? 'an' : 'a' };
  };
})();
