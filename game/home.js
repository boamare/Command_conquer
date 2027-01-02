/* Saltfront - the title page (story, factions, gallery) and the gallery of every unit and structure, which matches use as their guide. */
(function () {
  const B = SF.B, U = SF.U, SCENE = ['tide', 'kiln', 'drift'], STARS = [['bulwark', 'cairn', 'longeye', 'kite'], ['leviathan', 'anvil', 'slagger', 'wasp'], ['kestrel', 'nimbus', 'outrider', 'glider']];
  const LORE = [
    ['When the water left, the lighthouse keepers stayed at their posts. They poured concrete around the lamps, kept the radios running and took in whoever walked out of the dust. Their grandchildren still wear sea green, and nobody has moved them yet.',
      'Structures that mend themselves, three kinds of tower and the longest guns.', 'No fighter aircraft. Harpooners and towers have to keep the sky clear.'],
    ['The Company was a brickworks until it bought the stranded fleet for scrap. It melted the hulls down, found that armour plate sells better than bricks, and runs its reactors on what a submarine left behind. Shares are paid out in salt, and so are the crews.',
      'The heaviest tanks on the flats. Out of battle they repair themselves.', 'Slow on the march, with a single type of aircraft.'],
    ['Coastguard pilots with no coast left to guard. They turned drained harbours into runways, live off sunlight caught on solar panels and now carry everything that crosses the plain by air: mail, water and, for the right price, bombs.',
      'Fighters, bomber airships and flying crews. Quick, far-sighted, and builds farther from its base.', 'Lightly built. A fight on the ground at close range goes badly.']
  ];
  SF.pic = (n, alt) => { const i = new Image(); i.loading = 'lazy'; i.decoding = 'async'; i.alt = alt || ''; i.draggable = false; i.src = 'pics/' + n + '.webp'; return i; };
  /* the info line without a job title that stands right above it */
  SF.brief = d => { const j = d.job && SF.JOB[d.job].name + '. '; return j && d.info.startsWith(j) ? d.info.slice(j.length) : d.info; };
  const num = v => v.toLocaleString('en');
  /* the figures worth comparing, as [label, value] */
  SF.figures = function (ty) {
    const d = B[ty] || U[ty], L = [['Health', num(d.hp)]]; if (d.wpn) L.push(['Damage', Math.round(d.wpn.dmg / d.wpn.cd) + '/s'], ['Range', d.wpn.range]); if (d.heal) L.push(['Healing', d.heal + '/s']); if (d.cargo) L.push(['Hold', d.cargo]); if (d.speed) L.push(['Speed', d.speed]); if (d.power) L.push(['Power', (d.power > 0 ? '+' : '\u2212') + Math.abs(d.power)]); if (d.role === 'silo') L.push(['Missile', SF.NUKE.time + ' s']); if (d.time > 1) L.push(['Build time', d.time + ' s']); if (L.length < 4) L.push(['Sight', d.sight]); return L;
  };
  const group = ty => B[ty] ? 's' : U[ty].fly ? 'a' : U[ty].cat;
  /* K: helpers from main.js; at: {f, g} remembers the filters; open(type) shows the details */
  SF.gallery = function (K, at, open) {
    const { el, btn } = K, box = el('div', 'gal'), tabs = el('div', 'seg gf'), kinds = el('div', 'seg gk'), grid = el('div', 'guide'), note = el('p', 'dim');
    const draw = () => {
      tabs.textContent = ''; SF.FACTIONS.map(f => f.name).concat('Wildlife').forEach((n, i) => { const f = i > 2 ? -1 : i; tabs.appendChild(btn(n, at.f === f ? 'on' : '', () => { at.f = f; draw(); })); });
      kinds.textContent = ''; kinds.hidden = at.f < 0; if (at.f >= 0) [['', 'All'], ['i', 'Crews'], ['v', 'Vehicles'], ['a', 'Aircraft'], ['s', 'Structures']].forEach(([g, n]) => kinds.appendChild(btn(n, at.g === g ? 'on' : '', () => { at.g = g; draw(); })));
      note.textContent = at.f < 0 ? 'Belongs to nobody. Animals and trappers roam every map and go for troops that come too close, the dragon only where it is switched on.' : SF.FACTIONS[at.f].line; grid.textContent = '';
      for (const T of [U, B]) for (const ty in T) { const d = T[ty]; if (d.f !== at.f || (at.f >= 0 && at.g && group(ty) !== at.g)) continue; const b = btn('', '', () => open(ty)), top = el('div', 'gt'), st = el('div', 'gs'); b.dataset.type = ty; const ic = el('div', 'ic'); ic.appendChild(SF.pic(ty)); if (d.job) ic.appendChild(K.badgeEl(d.job));
        top.append(el('b', '', d.name), el('i', '', d.cost ? num(d.cost) : '')); const j = el('em', '', d.job ? SF.JOB[d.job].name : d.wild ? (ty === 'dragon' ? 'Monster' : d.wpn ? 'Hunter' : 'Animal') : d.turret ? 'Tower' : 'Structure'); if (d.job) j.style.color = SF.JOB[d.job].col; for (const [k, v] of SF.figures(ty).slice(0, 4)) { const s = el('span'); s.append(el('small', '', k), el('strong', '', v)); st.appendChild(s); } b.append(ic, top, j, el('span', 'gi', SF.brief(d)), st); grid.appendChild(b); }
    }; draw(); box.append(tabs, kinds, note, grid); return box;
  };
  /* the whole title page; o: {play, online, resume, help, details, web, full, at} */
  SF.home = function (K, o) {
    const { el, btn } = K, sec = (id, h, ...k) => { const s = el('section'); s.id = id; if (h) s.appendChild(el('h2', '', h)); s.append(...k); return s; }, go = id => () => document.getElementById(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    const hero = el('header', 'hero'), hin = el('div', 'in'), acts = el('div', 'acts'), more = el('div', 'more'), nav = el('nav'); let bg = SF.hero(K);
    acts.appendChild(btn('Play', 'go', o.play)); if (o.resume) acts.appendChild(btn('Continue saved match', '', o.resume)); acts.appendChild(btn('Play online', '', o.online)); if (o.replays) acts.appendChild(btn('Replays', '', o.replays)); if (o.fx) more.appendChild(o.fx()); more.appendChild(btn('Next view', 'view', () => { SF.hero.next(); const b = SF.hero(K); bg.replaceWith(b); bg = b; })); const apk = () => { const l = el('a', 'apk', 'Download for Android ' + SF.RELEASE); l.href = 'saltfront.apk'; l.download = 'saltfront-' + SF.RELEASE + '.apk'; l.title = 'Android app (APK), version ' + SF.RELEASE; return l; }; if (o.web) more.appendChild(apk()); const ver = btn('Version ' + SF.RELEASE, 'view ver', go('changes')); ver.title = 'What is new'; more.appendChild(ver);
    [['Story', go('story')], ['Factions', go('factions')], ['Units', go('units')], ['High scores', go('scores')], ['Version log', go('changes')], ['How to play', o.help]].forEach(([n, f]) => nav.appendChild(btn(n, '', f))); if (o.full) nav.appendChild(o.full());
    hin.append(el('h1', '', 'Saltfront'), el('p', 'lead', 'The sea is gone. What it left behind is worth fighting for. Raise a base, gather saltbloom and break every rival yard on the flats, alone or online with friends.'), acts, more); hero.append(bg, nav, hin);
    const story = sec('story', 'The tide went out and stayed out', ...[
      'Forty years ago the tide left the Long Shelf and did not return. Harbours found themselves a day\u2019s drive from the nearest water. Freighters settled onto the mud, leaned over and rusted where they lay. Once the last pools had dried, a white plain of salt was left, cracked into plates from one horizon to the other.',
      'Then the salt began to bloom. Pink crystals pushed up through the crust, and people learned to press them into fuel, metal and medicine. Whoever holds a bloom field eats. The golden kind is rare, grows where nobody is safe, and is worth two and a half times as much.',
      'Three peoples came through the dry years with enough machinery to claim the flats for themselves. Ask any of them who fired first and you will hear about the other two.'].map(t => el('p', '', t))); const wrap = el('div', 'st'), tx = el('div'); tx.append(...story.childNodes); wrap.append(tx, SF.pic('shore', 'A stranded freighter among saltbloom')); story.appendChild(wrap);
    const lands = el('div', 'lands'); SF.LANDS.forEach((l, i) => { const w = Object.values(SF.WILD).find(x => x.land === i), d = el('div'); d.append(el('b', '', l.name), el('span', '', l.line + ' Home of the ' + w.name + '. Storms: ' + SF.SKY.lands[i].map(k => SF.SKY.kinds[k].name.toLowerCase()).join(' and ') + '.')); lands.appendChild(d); }); story.append(el('h3', '', 'Where you fight'), lands);
    const fac = sec('factions', 'Three factions'); SF.FACTIONS.forEach((f, i) => { const a = el('article', 'f' + i), t = el('div', 'tx'), dl = el('dl'), P = SF.POWER[i], st = el('div', 'stars'); for (const [k, v] of [['Strong', LORE[i][1]], ['Weak', LORE[i][2]], [P.name, P.info]]) dl.append(el('dt', '', k), el('dd', '', v));
      STARS[i].forEach(u => { const b = btn('', '', () => o.details(u)); b.append(SF.pic(u), el('span', '', U[u].name)); st.appendChild(b); }); t.append(el('h3', '', f.name), el('p', 'line', f.line), el('p', '', LORE[i][0]), dl, st); a.append(SF.pic(SCENE[i], f.name + ' base'), t); fac.appendChild(a); });
    const units = sec('units', 'Units and structures', el('p', '', 'Everything you can build, with its figures. Tap an entry to see what it is good against.'), SF.gallery(K, o.at, o.details));
    const best = sec('scores', 'High scores', el('p', '', 'The best victories from around the world, up to ten per device. Every victory counts, against the computer or online. Harder rivals, more of them, a quick win and few losses bring the most points.'), SF.board(el));
    const log = sec('changes', 'Version log', el('p', '', (o.web ? 'Version ' + SF.RELEASE + ' is live now, here and as the Android download.' : 'You are playing version ' + SF.RELEASE + '.') + ' For an online match, everybody needs the same version.')); SF.CHANGES.forEach(([v, d, L], i) => { const a = el('details'), h = el('summary'), u = el('ul'); a.open = i < 3; h.append(el('b', '', v), el('span', 'dim', new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))); for (const x of L) u.appendChild(el('li', '', x)); a.append(h, u); log.appendChild(a); });
    const foot = el('footer'), fa = el('div', 'acts'); fa.append(btn('Play', 'go', o.play), btn('Play online', '', o.online)); foot.append(fa, el('p', 'dim', 'Version ' + SF.RELEASE + '. Runs in the browser and as an Android app; both can play in the same online match.')); if (o.web) foot.appendChild(apk());
    return [hero, story, fac, units, best, log, foot];
  };
  SF.SCENE = SCENE;
})();
