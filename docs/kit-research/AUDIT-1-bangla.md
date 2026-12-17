# AUDIT-1: 25 Bangla reels against the master kit map

Research only, no implementation. This audit tests whether `MASTER.md` (and the dimension files 01–08 it points to) can
make any Bangla reel a Facebook page would post. 25 realistic stories of 40–60 s were written across the genres and
places the brief listed. Each is broken into 6–10 shots, every kit item it needs is listed, and each item is scored.

## How items are scored

| Tag | Meaning |
|---|---|
| **[E]** exact | The map names it: in MASTER at P0, or as a named row in a dimension file. |
| **[E†]** exact, late | Named, but only at P1 or P2, so a P0-only build does not have it. It counts as exact in the percentages; the "late" column shows how much each story leans on P1/P2. |
| **[V]** variant | A variation of something mapped: a new recipe, parameter value or state on an existing system. |
| **[S]** substitute | Nothing close is mapped, but a near stand-in would read fine on a phone. |
| **[M]** MISSING | Nothing in the map covers it, or the architecture cannot express it. |

I was strict about function, not just nouns. "Stadium" is exact as a place, but "the crowd stands up on a six" is
missing, because crowd strips are static backdrops. Each story also gets a **key-beat** verdict. The question is whether
the beat the reel exists for (the punchline, scare or tear) works with the map. Item percentages flatter the map,
because a reel with 95% coverage still fails if the missing 5% is the joke.

Shot lines use the camera codes from 06 (WS, MS, CU, INS, POV_FP, CREEP and so on). Story titles are in romanised Bangla.

## Headline

- **Average item coverage:** 75% exact (of which 16% of all items are P1/P2 only), 18% variant, 0.5% substitute,
  **5.8% missing**. In total 985 item uses, 57 of them MISSING, which collapse into **26 distinct gaps**: 15 architectural and 11 content (§3).
- **Key beat works:** 7 of 25 stories (S09, S11, S12, S16, S17, S20, S25). **Partly:** 12. **Fails:** 6 (S05 nishi,
  S06 CCTV lockup, S08 possession, S10 Nasruddin, S19 Ekushe, S24 haor flood).
- **What fails is structure, not nouns.** Most missing items are things the architecture cannot express: moving crowds,
  possession, a scene shown inside a screen, written text appearing, water with depth, three or more bodies in one
  interaction, creatures interacting with people, and voices. The noun inventory (places, props, costumes, creatures)
  is close to complete for Bangla stories once P1 is included.
- **P0 alone is not enough for the calendar.** 1952, 1971, Puja, Boishakh and the haor stories take 23–30% of their
  items from P1/P2, so a P0-only build fails in those seasons.

---

## 1. The 25 stories

### S01. "Remote-er juddho" (shashuri vs bou), skit, 50 s

1. Hook: INS remote; two hands slap onto it at once; SMASH.
2. WS living room, evening: shashuri and bou at opposite sofa ends.
3. TV INSCENE: a serial's triple zoom; shashuri leans in.
4. Bou switches to BD vs IND, last over; son walks in, freezes between them.
5. Tug-of-war, son yanked left and right; FREEZE, record scratch, deadpan to lens.
6. Load-shedding: TV dies, IPS beeps; faces lit by a phone torch.
7. Both lean over the son's phone: score on one half, serial on the other.
8. Power returns; both pretend nothing happened; son fans himself, sweat drop.

Kit: Place: living_room [E]; evening [E]; load-shedding night preset [E]. Char: mother-in-law archetype [E]; sari_white_elder [E]; daughter-in-law [E]; shalwar_kameez_orna [E]; son/hero [E]; elder glasses half-moon [E]; distinctness solver [E]. Props: sofa set [E]; flat TV [E]; TV remote [E†]; IPS unit [E†]; smartphone [E]; hand fan [E]; ceiling fan [E]; photo frame [E]. Actions: two-hand simultaneous grab of one small prop [M]; tug-of-war [V]; son yanked between two people [V]; deadpan to camera [E]; fanning [E†]; lean in [E]; snatch [V]. Expr: smug [E]; angry [E]; nervous [E]; sweat drop [E]. Camera: HANDS INS [E]; CRASHZOOM [E]; FREEZE [E]; TWO framing [E]; THREE framing [E†]. Screens: TV playing an in-world drama serial with its own characters [M]; TV cricket broadcast [V]; phone live score [V]; split phone screen shared view [S]. FX/Light: blackout cut [E]; phone torch light [E]; TV glow [E]. Sound: serial triple-zoom whoosh [E]; boing [E]; record scratch [E]; IPS beep [E†]; crowd roar from TV [E]; fan hum [E]. Text: Bangla subtitle [E].

Verdict: fine except the gag itself. The TV can only show UI kits, so the serial falls back to a "news" texture.

### S02. "Ami meeting e" (chat story, couple comedy + cricket), 45 s

1. Hook: FULL chat. Wife: "Koi tumi?" Him: "Boss er sathe meeting e."
2. WS stadium stands: him in jersey and face paint, screaming, phone in hand.
3. Chat: "Pichhone eto shobdo keno?" He types, deletes: "AC r shobdo."
4. A six; the crowd stands; he jumps; the phone flies; INS phone lands face-up.
5. Video call: "Bou calling"; he hides the jersey with a hand.
6. Remote tile: she sees the crowd wave behind him; anger vein.
7. Stadium big screen: "Fan of the match", his face.
8. Chat: her location pin, "Gate 3 e ashchi." Dun dun dunnn.

Kit: Place: stadium/cricket ground [E†]; stadium crowd strip [E]; floodlights night [E†]; bedroom_urban [E]. Char: hero [E]; heroine [E]; jeans_tshirt [E]; cricket jersey [E†]; face paint [E†]; flag held [E†]. Props: smartphone [E]; flag [E†]. Actions: jump for joy [E]; type, delete, retype [E]; phone flies out of hand [V]; hide jersey with hand [S]. Crowd: crowd stands up on a six, Mexican wave [M]. Expr: love-struck/joy [E]; nervous [E]; angry [E]; eye twitch [V]. Camera: chat FULL [E]; video call kit [E]; screen dive [E]; INS [E]; low angle crowd [E]. Screens: typing, delete, deleted tombstone [E]; location pin message [V]; incoming call [E]; remote tile showing a live 3D scene of another place [M]; stadium LED big screen showing a character [M]. FX: anger vein [E]; speed lines [E]. Sound: crowd roar [E]; message ping [E]; dun dun dunnn [E]; generic ringtone [E]. Text: Bangla chat text with emoji [E]; Bangla typing char by char [E].

Verdict: the chat half is solid. Both reveals need a scene rendered inside a screen, which the map lacks.

### S03. "Ek chhagol, dui bhai" (courtroom comedy with a moral), 55 s

1. Hook: CU goat chewing paper; title "Mamla nong 420".
2. EWS court premises: two brothers in lungi pull one goat on two ropes.
3. WS courtroom: raised bench, lawyers in black, packed benches; goat in the dock.
4. Lawyers argue and object; gavel; impact star.
5. Goat eats lawyer B's file; court laughs; judge hides a smile.
6. Judge: "Chhagol nijei bolbe." Brothers kneel at opposite walls, calling it.
7. TOP: goat walks, stops, turns to the younger brother; 2 s flashback of him feeding it.
8. Elder brother cries and hugs him; moral card.

Kit: Place: court premises [E†]; courtroom [E†]; memory_flashback filter [E]; village_homestead [E]. Char: judge [V]; lawyer gown + bands [E†]; two brothers, lungi_genji_gamcha [E]; public extras in benches [V]; court peon [S]. Creature: goat [E]; goat eats paper (creature eats prop) [M]; goat walking deliberate choice path [V]. Props: gavel [E†]; files [E]; Bangladesh flag [E†]; ropes on goat collar, two leads [V]; jackfruit leaves bundle [S]. Actions: lawyer argue/point [E]; objection rise [V]; kneel and call an animal [V]; hug/kolakuli [E]; cry [E]; two people leading one animal [M]. Crowd: public benches laugh in unison [V]. Camera: TOP [E†]; EWS [E]; LOW on judge [E]; MEMORY [E]. FX: impact star on gavel [E]; ellipsis [E†]. Sound: gavel [V]; goat bleat [E]; laugh track [E†]; sad music [E]. Text: moral end card [E]; title card "Mamla nong" [E].

Verdict: works at P1, but the goat's acting is the joke, and there is no human–creature template.

### S04. "Machh de" (mechho petni at the pond), narrated horror, 50 s

1. Narrator over EWS: village by the beel, moonlit fog; title "Shotti ghotona?"
2. FOLLOW: fisherman on the aal at night, fish basket, hurricane lantern.
3. Bamboo grove creaks; tiktiki calls; lantern flickers.
4. POV_FP: woman in white sari on a tamarind branch, hair over face, feet backward.
5. Nasal voice: "Kashem, ekta machh de." CU sweat.
6. He throws a koi; her arm stretches 5 m and snatches it.
7. He runs; INS: fish vanish from the basket one by one.
8. Home: basket holds one bone; he faints. Narrator: avoid the pond at night.

Kit: Place: horror_night_village [E]; village_path/aal [E]; bamboo_grove [E]; pond_ghat [E]; village_homestead door [E]; fog [E]; moonlit night [E]. Char: farmer/fisherman [E]; wife [E]. Creature: mechho bhoot (female) = petni + fish trait [V]; petni [E]; backward feet [E]; arm stretch [E]; tamarind tree [V]; ghost sitting on a branch [V]; tiktiki [E]. Props: khalui fish basket [V]; hurricane lantern [E]; koi/rui fish [E]; fish bone [E]. Actions: walk tired/nervous [E]; throw [E]; ghost grabs prop from human across distance [V]; fish vanishing from a basket one by one (content count state) [M]; run panic [E]; faint [E]; open door [E]. Expr: afraid [E]; sweat [E]. Camera: FOLLOW [E†]; POV_FP [E]; DUTCH [E]; INS [E]; CREEP [E]. FX/Light: lantern flicker [E]; ghost transparency [E]; glowing eyes [E]. Sound: nasal ghost voice ("khona") [M]; crunch [V]; fox howl [E]; owl [E]; bamboo creak [V]; heartbeat [E]; narrator voice [V]. Text: Bangla title [E].

Verdict: best-covered horror. The nasal "khona" voice makes her a petni; without it she is a generic white sari.

### S05. "Nishi daak" (night caller), narrated horror, 45 s

1. Narrator over INS: clock 2:59 a.m.; title "Tin bar dakle shara diyen na".
2. WS village bedroom, kupi low: boy under a net on a khat, dadi on the floor.
3. A voice at the door in his mother's voice (she works in Dhaka): "Rafi..."
4. He smiles, lifts the net; a shadow under the door gap does not move.
5. Second call; he lifts the latch; CU latch.
6. Dadi grabs his wrist and lays an iron sickle across the threshold.
7. The third call becomes a growl; the shadow climbs the wall; the flame lies flat.
8. Morning: mother calls on a keypad phone; scratches on the door outside.

Kit: Place: bedroom_village [E]; deep night [E]; dawn [E]; door/threshold [E]. Char: naughty kid/boy [E]; grandmother [E]; sari_white_elder [E]; mother [E]. Creature: nishi [E]; shadow stretching up a wall [V]. Props: khat [E]; mosquito net [E†]; kupi [E]; door latch [V]; sickle [E]; keypad phone [E]; wall clock [E]. Actions: lift net [V]; lift latch [V]; grab wrist [V]; place object on floor [E]; shake head [E]. Expr: happy to afraid blend [E]. Camera: INS [E]; low angle at door gap [E]; CREEP [E]; MCU [E]. FX/Light: kupi flame flattening [V]; shadow figure [E]; scratch marks decal [V]. Sound: a ghost speaking in a known character's voice (voice mimic) [M]; growl [V]; crickets [E]; phone ring keypad [E]. Text: title [E]; time stamp [E].

Verdict: fails on its device. With no voice casting there is no "mother's voice" to copy and warp.

### S06. "Lockup e kotojon?" (police station, CCTV horror story time), 50 s

1. Hook: CCTV frame, timecode 02:14, "LOCKUP CAM 2"; title "Thana-r CCTV footage".
2. WS thana at night: constable at the desk, FIR register, flask, wireless crackles.
3. He counts four prisoners through the bars; the CCTV insert shows three.
4. REWIND: a fourth man in 90s lungi appears only on flicker frames.
5. Torch at the bars; tube light flickers; the man faces the wall.
6. CU: his head turns 180°; blurred on CCTV, clear to the eye; jump scare.
7. Morning: the OC finds a 1998 death in the old register; the photo matches.
8. CCTV: four men asleep, and the constable now inside the lockup.

Kit: Place: police station interior [E†]; night [E]; tube light [E]. Char: police_generic constable [E]; OC [E]; prisoners in lungi [E]; old-style 1990s ghost prisoner [V]. Creature: generic bhoot on human rig [E]. Props: FIR register [E†]; tea flask/thermos [E†]; wireless set [E†]; torch [E]; old file with photo [V]; walkie-talkie [E]. Actions: count [V]; walk to bars with torch [E]; head turns 180° (impossible rotation beyond rig limits) [M]. Expr: suspicious [E]; afraid [E]. Camera/POV: CCTV POV with timecode, camLabel [E]; REWIND [E†]; character visible only on CCTV frames, not in third-person shots (per-POV visibility) [M]; jump cut [E]; CU [E]. FX/Light: tube light flicker [E]; jump scare [E]; glitch [E†]; face blur only in one view [M]. Sound: wireless static [V]; tube buzz [V]; heartbeat [E]; sting [E]. Text: title [E]; timecode digits [E].

Verdict: the CCTV kit is strong, but the scene graph cannot say "visible on this camera only".

### S07. "Cabin nombor 207" (launch journey ghost), narrated horror, 55 s

1. Narrator over EWS Sadarghat at dusk: lit three-deck launches, porters.
2. Student going home for Eid climbs the gangway; deck crowd on mats.
3. Cabin: an old man on the lower bunk, clothes damp, a puddle at his feet.
4. He talks about a launch that sank "right here".
5. Storm: the launch rolls; water rises around his ankles only.
6. Hero runs to the rail; crew pull life jackets; the bunk is empty; wet footprints lead to the rail.
7. Dawn, Barishal ghat: a memorial wall of names; the old man's photo.
8. Narrator: "Nodi kichhu bhole na."

Kit: Place: launch ghat/Sadarghat [E†]; launch cabin/deck [E†]; river at night with lit launches [E†]; storm [E]; dawn [E]; memorial wall [M]. Char: student hero [E]; old man [E]; porters with headloads [E†]; launch crew [V]; deck crowd on mats [V]. Creature: drowned ghost on human rig [V]. Props: launch [E]; bunk [V]; bag [E]; life jacket [M]; framed photo [E]; mats [E]. States: character wet and dripping clothes [V]; puddle growing under one character [M]. Actions: climb gangway [V]; sit on bunk [E]; sway with vehicle roll [V]; run [E]; look back [E]. Camera: EWS [E]; DUTCH [E]; HANDHELD [E]; PULL reveal [E]. FX/Light: lightning [E]; swinging deck bulb [E†]; wet footprints decal sequence [E†]; local water rising only around one character [M]; rain [E]. Sound: launch horn [E]; river lapping [E]; storm [E]; creak [V]; narrator [V]. Text: title [E].

Verdict: the place is mapped (P1); the scare needs local water (a puddle, ankle depth), which the map lacks.

### S08. "Pukur ghat e shondhya" (shakchunni possesses a bou; the ojha), horror, 60 s

1. Hook: CU shankha-pola on a wet hand at the ghat at dusk; anklet; DUTCH.
2. Bou washes pots; a red-bordered white sari figure stands behind her in the water.
3. The shakchunni steps into her (double exposure); her eyes turn white.
4. Night: bou eats raw fish, laughing in a deep voice; shashuri drops the hari.
5. The ojha arrives: patched robe, beads, broom, mustard in a fire pot.
6. Jhar-phuk and mustard smoke; she screams in two voices; the room shakes.
7. A smoke shape tears out of her back into the pond; she collapses into shashuri's arms.
8. Dawn: a white sari floats on the water.

Kit: Place: pond_ghat [E]; dusk [E]; kitchen_village [E]; village_homestead [E]. Char: bou [E]; sari_cotton with sindoor, shankha-pola [E]; shashuri [E]; fakir_ojha [E†]; family extras [E]. Creature: shakchunni [E]; ghost entering a person and leaving her (two characters merged into one body, then split) [M]; possessed state [E†]; smoke silhouette leaving the body [V]. Props: hari, pots [E]; raw fish [E]; ojha's broom, mustard seeds, fire pot [E†]; floating sari (cloth floating on water) [M]. Actions: wash pots at ghat [E†]; eat raw fish with both hands, feral [V]; jhar-phuk blowing over a person [M]; ojha chant with broom sweeps [V]; collapse into someone's arms [V]; scream [E]. Expr: possessed face [V]; afraid [E]. Camera: DUTCH [E]; INS [E]; SHAKE [E]. FX/Light: double-exposure overlap of two characters [M]; room shake [E]; smoke [E]; mustard sparks [V]. Sound: two voices at once from one mouth [M]; nupur [E]; ghost laugh [E]; hari clang [V]. Text: title [E].

Verdict: the story a bhoot page is expected to post, and the architecture cannot say it (see §4.2). Rule 8 applies: the bou's markers must match a shakchunni.

### S09. "Gopal-er tak" (Gopal Bhar and the king's barber), folk comedy, 50 s

1. Storybook title: "Raja Krishnachandra-r shabha".
2. WS durbar: king, courtiers on cushions; Gopal (bald, pot belly, dhoti) bows.
3. The jealous barber-courtier calls Gopal's bald head an omen.
4. Gopal: "My head shines because I hide nothing inside." Gasps.
5. King orders the barber to shave him; the barber shaves air.
6. Gopal asks a coin per hair cut; INS empty palm.
7. The barber eyes the king's beard; the king covers it in panic.
8. Court roars; Gopal winks to the lens; page turns.

Kit: Place: palace hall/durbar [E†]; folk_timeless era [E]; storybook frame [E]. Char: king [E]; Gopal Bhar [V]; courtiers, minister [E†]; barber [V]; fan-bearer [V]; storybook palette [E]. Props: throne [E]; razor [E†]; coins [E†]; cushions [V]; chamar/pankha fan on a pole [V]. Actions: bow/salaam to king [E]; laugh [E]; shave [V]; wink to camera [V]; cover beard [V]. Expr: smug [E]; surprised [E]; embarrassed [E]. Crowd: courtiers react in sequence [V]. Camera: GROUP [E]; LOW on king [E]; INS [E]; PAGE transition [E†]. FX: comic symbols [E]; sparkle on bald head [E]. Sound: laugh [E]; sitar/folk sting [E†]. Text: storybook title in Bangla [E].

Verdict: good fit. Gopal must look the same every episode (canon), which the freshness engine would fight.

### S10. "Nasruddin, chhele ar gadha" (who to please), moral tale, 50 s

1. Storybook: Nasruddin (turban, robe, beard), his son and a donkey on a dusty road.
2. Village 1, tea stall: "Gadha thakte hete jay!" The son rides.
3. Village 2, elders: "Buro hete!" They swap.
4. Village 3, women at a well: "Nishthur baap!" Both ride; the donkey sags.
5. Village 4: "Poor donkey!" They carry it, legs tied to a pole.
6. On a bamboo bridge it wriggles; all fall into the khal; splash.
7. Wet on the bank, to the lens: "Shobaike khushi korte gele, gadha-o haraben."
8. Moral card.

Kit: Place: village_path [E]; tea_stall [E]; tube well/well [E]; bamboo bridge (shanko) [M]; canal/khal [V]; four distinct villages in a row [V]. Char: Nasruddin [V]; son [E]; villagers [E]; women at well [E]. Creature: donkey [E†]; donkey sags under weight [V]; donkey legs tied, carried upside-down on a pole [M]. Props: bamboo pole [E]; rope [E]. Actions: ride donkey [E†]; two riders on one animal (saddle "rider(s)" exists for horse and elephant) [V]; two people carrying one load on a pole (shared shoulder socket) [M]; fall off a bridge [V]; walk beside an animal leading it [V]. Expr: confused [E]; embarrassed [E]. Camera: TRUCK alongside [E]; WS [E]; deadpan to camera [E]. FX: splash [E]; wet state on characters [V]. Sound: donkey bray [V]; splash [E]; comedy music [E]. Text: moral card [E]; each village line as subtitle [E].

Verdict: fails at the punchline (the pole carry). West Asian costume is P2; the donkey is P1.

### S11. "Sonar kathi rupor kathi" (Thakurmar Jhuli), narrated fairy tale, 60 s

1. Narrator, storybook: a prince on a white pankhiraj flies over seven seas at dusk.
2. A silent rakkhosh palace; bones at the gate.
3. A princess asleep; a gold stick at her head, a silver stick at her feet.
4. He swaps the sticks; she wakes: "Rakkhoshi ashche!"
5. Ground shakes; the rakkhoshi sniffs: "Hau mau khau..."
6. The princess swaps the sticks back on him; he lies as if dead.
7. The rakkhoshi leaves; they flee on pankhiraj; the palace crumbles.
8. "Tarpor tara shukhe..."; book closes.

Kit: Place: palace exterior [E†]; palace bedchamber [V]; sea/ocean strip [E†]; sky dusk [E]; condition ruined/crumbling animated [V]. Char: prince [E]; princess [E]; storybook palette [E]. Creature: pankhiraj [E†]; rakkhosh, female variant rakkhoshi [V]; sniff action [V]. Props: golden bed [V]; gold and silver sticks [E]; bones [V]; crown [E]. Actions: ride a flying creature [E†]; lie still as if dead [E]; sleep and wake [E]; hide [E]; flee holding hands [V]. Expr: afraid [E]; love-struck [E]. Camera: AERIAL over sea [E†]; EWS [E]; LOW on rakkhoshi [E]. FX: magic glow on sticks [E]; ground shake [E]; crumble/collapse of a building [M]. Sound: "hau mau khau" deep voice [V]; wingbeats [V]; folk music [E†]. Text: storybook title [E].

Verdict: works at P1. The rakkhoshi's rhyme needs a monster voice recipe (G10).

### S12. "Abbu-r Eid er panjabi" (rickshaw-puller father), tear-jerker + Eid, 55 s

1. Hook: INS coins and creased notes counted on a rickshaw seat; rain on the hood.
2. WS chand raat, waterlogged street: father pulls, plastic sheet on his head.
3. A passenger underpays; he pleads with folded hands.
4. Lit night stall: he holds a small panjabi on a hanger; too dear; he bargains.
5. Crescent over the slum; he walks home soaked, the packet under his shirt.
6. Morning: the son spins in a slightly big panjabi; the father smiles through tears.
7. Eid prayer rows from behind; the son holds his finger.
8. Kolakuli; the son gives him a salami envelope with 10 taka; he breaks down.

Kit: Place: city_street [E]; waterlogged condition [E]; rickshaw [E]; night bazaar/clothes stall with lights [V]; slum [E†]; mosque_exterior Eid prayer [E]; chand raat sky with crescent [E]. Char: rickshawala [E]; poor man [E]; son [E]; passenger [E]; shopkeeper [E]. Props: rickshaw [E]; coins [E†]; taka notes [E]; plastic sheet [E]; panjabi on a hanger (garment as a prop, not worn) [M]; price tag [V]; salami envelope [E]; fairy lights [E]. Actions: pedal [E]; plead folded hands [E]; count money [V]; spin to show clothes [V]; kolakuli [E]; hold a parent's finger [V]; cry [E]. Costume state: oversized fit on child [M]; soaked clothes [V]. Crowd: prayer rows from behind [E]. Camera: INS [E]; WS [E]; MS [E]; SLOMO kolakuli [E]. FX/Light: rain [E]; rain on hood [V]; fairy lights [E]; golden morning [E]. Sound: rain on tin/hood [E]; sad music [E]; rickshaw bell [E]; Eid crowd [V]; distant takbir [V]. Text: "Chand raat" title [E].

Verdict: works. The two most moving images (the panjabi on a hanger, the too-big fit) need cloth as an object.

### S13. "Ma, ami ashchhi" (old mother in hospital, son abroad), tear-jerker, 55 s

1. Hook: monitor beeps; INS a wrinkled hand on a keypad phone.
2. WS government ward at night: relatives on floor mats; mother on oxygen.
3. Video call: son in a cramped Malaysian dorm; "Next month ashchhi."
4. She pulls her mask down: "Kheyechish?"; the nurse scolds gently.
5. Sepia flashback: she feeds him rice under a lantern.
6. After the call his wallet app shows too little for a ticket; he cries on the bunk.
7. Morning: the bed is empty, the sheet folded; the phone shows "Missed call (17)".
8. Card: "Ma-r shathe kotha bolun. Aj-i."

Kit: Place: hospital_ward [E]; floor mats with relatives [V]; labour dorm room with bunks [V]; memory_flashback [E]; village kitchen night [E]. Char: grandmother/mother elder [E]; sari_white_elder [E]; nurse [E†]; son young adult [E]; child son [V]. Props: hospital bed [E]; heart monitor [E†]; oxygen mask [E†]; keypad phone [E]; smartphone [E]; drip stand [E†]; plate of rice [E]; hurricane lantern [E]. Actions: feed someone [E†]; pull mask down [V]; sit and cry [E]; fold sheet [M]. Expr: sad [E]; crying [E]; forced smile [E]. Camera: INS [E]; video call [E]; MEMORY [E]. Screens: payment wallet balance [E]; missed-call log with count [E]; video call poor connection [E]. FX/Light: sepia [E]; night ward tube light [E]. Sound: monitor beep [E†]; sad music [E]; hospital bed [E†]. Text: closing CTA card [E].

Verdict: the template tear-jerker, well covered. The remote tile shares S02's gap, but a split screen can stand in.

### S14. "Probashi ferot" (migrant worker comes home), tear-jerker, 60 s

1. Hook: INS labour-camp calendar, 1,095 days crossed.
2. Bunks, dripping AC, men sharing one tray; he packs a shawl, a watch, toys.
3. Dhaka arrivals: he pushes a trolley; nobody waits.
4. Night coach: window seat; city lights then dark fields; calls home, no answer.
5. Dawn: the suitcase on his head; villagers look away.
6. Homestead: father in white on the veranda; a fresh grave with a bamboo fence.
7. He lays the shawl on the mound; dua.
8. Father's hand on his shoulder; WS from behind; title.

Kit: Place: Gulf labour camp [V]; desert heat haze [E†]; airport arrivals hall interior [V]; bus_interior night [E]; window with scrolling view, changing from city to fields in one shot [V]; village_path [E]; village_homestead [E]; graveyard / fresh grave with bamboo fence [V]; pond [E]; dawn [E]. Char: probashi [E†]; Gulf workwear [E†]; co-workers [E]; father [E]; villagers [E]. Props: calendar with crosses [E]; bunk [V]; suitcase [E]; shawl [E]; watch [E]; toys [V]; luggage trolley [S]; tray of rice shared by many hands [V]. Actions: pack a suitcase [V]; push trolley [V]; head-load walk [E]; kneel at grave [V]; dua [E]; lay cloth over a mound (drape a cloth on a surface) [M]; hand on shoulder [V]. Expr: hopeful to grief [E]. Camera: INS [E]; WS from behind [E]; window FGFRAME [E]. FX/Light: heat haze [E†]; dawn fog [E]. Sound: airport announcement [E]; bus engine [E]; dial tone unanswered [V]; sad music [E]; azan distant [E†]. Text: closing line [E]; calendar numerals [E].

Verdict: five places, each close, but the emotion is the unbroken journey, and nothing joins the places (G12).

### S15. "Shelai machine theke graduation" (garments worker motivation), 50 s

1. Hook: INS needle racing; supervisor shouts; title "Shilpi, 19".
2. Factory floor: machine rows, tube lights; she sews.
3. 10 p.m. shift change: thousands pour out of the gate; she buys a guide book.
4. Slum room, one bulb: she studies and falls asleep on the book.
5. FAST montage: seasons in the window, calendar, exam hall, "GPA 5".
6. Convocation: gown and cap; she throws the cap; her mother in a burqa claps.
7. Years on, at the same gate as an HR officer, she talks to a new girl.
8. Text: "Shuru jekhan thekei hok."

Kit: Place: garment factory floor [E†]; factory exterior/gate [E†]; slum room [V]; exam_hall [E]; university convocation ground or auditorium [M]; footpath book stall [V]. Char: garments_worker [E]; supervisor [V]; mother in burqa [E]; graduate in gown and mortarboard cap [M]; office_wear HR [E]. Props: sewing machine row [E†]; fabric stack [E†]; ID lanyard [E]; guide book [E]; bulb [E]; result screen [E]; mortarboard throw [M]. Actions: sew (two-hand loop) [E†]; study, fall asleep on book [E]; throw cap and catch [V]; clap [E]; talk [E]. Crowd: shift change pours out of a gate (flowing crowd) [M]; convocation crowd throwing caps [M]. Expr: tired [E]; determined [E†]; proud [E†]. Camera: INS [E]; FAST montage [E†]; window time-lapse with season change in one shot [V]; LOW hero [E]. FX/Light: tube light [E]; bulb [E]. Sound: machine clatter [V]; supervisor shout [E]; motivational music [E†]. Text: big text card [E].

Verdict: the factory, slum and exam are mapped. Both payoffs (gate, convocation) are moving crowds.

### S16. "POV: SSC exam er prothom 10 minute" (POV meme), 40 s

1. Caption "POV: tumi SSC porikkha dite boshecho"; POV_FP: admit card, pens.
2. The invigilator with a cane hands out papers; the text blurs.
3. Sweat drop; a neighbour whispers "3 number ta?"; the invigilator's eyes snap over.
4. The pen dies; you shake it; ink splatters on your shirt.
5. He stops at your bench; CU his shoe beside yours (slip hidden in yours).
6. Bell: "Ar 2 ghonta 50 minute"; FREEZE on despair.
7. Result day: mother holding a slipper; "Result loading..."
8. "GPA 5"; the slipper drops; hug; caption "Allah bachaise".

Kit: Place: exam_hall [E]; bedroom/living_room [E]. Char: teacher invigilator [E]; school_uniform [E]; classmate [E]; mother [E]. Props: bench [E]; admit card [E]; exam paper [E]; pens [E]; cheat slip [E]; cane [E]; wall clock [E]; slipper [E]; smartphone [E]. Actions: POV hands writing [E]; shake pen [V]; hide slip in shoe [V]; whisper [E†]; invigilator walk aisle [E]; drop slipper [E]; hug [E]. Costume state: ink stain on shirt [V]. Expr: nervous [E]; sweat [E]; relief [E]. Camera: POV_FP with handsRig [E]; caption top MEME_TOP [E]; blur on question paper [V]; CU shoes INS [E]; FREEZE [E]. Screens: exam result kit [E]; loading spinner [E]. FX: sweat drop [E]; ink splat [V]. Sound: school bell [E]; pen click [V]; sad trombone [E]; cheer [E]. Text: meme caption [E]; Bangla question paper text [E].

Verdict: near-complete; the map was built for this. Risk: every exam reel uses the same five props.

### S17. "File-er ayu" (office satire: a government file), 50 s

1. Hook: a dusty file, red ribbon, cobweb, a fly; title "File nong 4321, boyosh 7".
2. WS govt office: slow fan, file stacks, clerks at tea; a citizen in lungi on a bench.
3. "Amar pension file?" Whip pans along a chain of pointing fingers.
4. Calendar pages fly; his beard whitens on the bench.
5. The peon whispers "cha-pani"; an envelope slides under a file.
6. The file grows legs and runs desk to desk, stamped at each.
7. It reaches him: it belongs to another man with his name.
8. He faints; the fan stops; load-shedding; caption.

Kit: Place: govt office [E†]; daytime tube light [E]. Char: lazy employee/clerk [E]; boss officer [E]; peon [V]; citizen elder in lungi [E]; fictional only [E]. Props: red-tape files [E]; cobweb [V]; ceiling fan [E]; steel almirah [E]; tea cups [E]; rubber stamp [E†]; envelope [E]; bench [E]; calendar [E]. Creature: fly [E]; living object file [E]. Actions: point to next desk [E]; slip envelope [V]; stamp [E†]; faint [E]; sign [V]. Ageing in one shot (beard grows, hair whitens continuously) [M]. Expr: bored [E]; sleepy [E]; contempt [E]. Camera: WHIP chain [E]; time-lapse FAST [E†]; INS [E]. FX: calendar pages flying [V]; dust motes [E†]; blackout [E]. Sound: fan hum [E]; stamp thump [V]; typewriter [E]; comedy music [E]. Text: caption [E]; file label text slot [E].

Verdict: well covered; living objects carry it. In-shot ageing is the one hole.

### S18. "Dadur radio" (a 1971 memory on Victory Day), narrated, 60 s

1. Hook: INS an old transistor radio; 16 December, flags outside.
2. Grandfather on the rooftop with a flag: "Ei radio-tai amader shahosh chhilo."
3. Flashback, desaturated with grain: 1971, boys huddle round the radio at night.
4. His mother writes a letter by a kupi; the words appear as she writes.
5. A boat in the reeds: three muktijoddha, rifles; huts burn on the far bank.
6. Truck headlights; faceless silhouettes; the boat hides under hyacinth; heartbeat.
7. Dawn: villagers run out with the flag, cheering; he hugs his mother.
8. Present: he tunes the radio; the grandson salutes; title "Mone rakhi".

Kit: Place: rooftop [E]; war71 era village [E†]; burnt huts far strip [E†]; river at night [E]; reeds/water hyacinth [E]; road at night [V]; dawn [E]. Char: grandfather [E]; muktijoddha [E†]; faceless army silhouettes [E†]; mother sari over head [E]; grandson [E]; young version of the grandfather [V]. Props: transistor radio [E]; flag [E†]; kupi [E]; letter [E]; rifle [E†]; dingi boat [E]; army truck [V]; water hyacinth [E†]. Actions: row [E]; huddle around a radio [V]; write letter [E]; hide in water under plants (partial submersion) [M]; salute [E†]; hug [E]; run with flag [V]. Crowd: villagers cheering and running in [M]. Expr: determined [E†]; afraid [E]; joy [E]. Camera: MEMORY [E]; SILH [E†]; CREEP [E]; INS [E]. FX/Light: desaturated war grade + grain [E†]; headlights [E†]; fire far [E]; handwriting appearing in sync with a hand writing it [M]. Sound: radio broadcast voice (original, not archival) [V]; heartbeat [E]; boat oars [E]; crickets [E]; solemn music [E]. Text: date card "16 December 1971" [E].

Verdict: the era pack covers the look and the respect rules hold. The letter and the victory crowd are holes.

### S19. "Ekushe-r probhat" (1952 Language Movement), narrated, 55 s

1. Hook: Bangla letters float off a page and gather into a flame; title "21 February 1952".
2. B&W with red: students at Amtala paint placards, "Rashtrobhasha Bangla chai".
3. INS: a brush paints the letters stroke by stroke.
4. Groups of ten break Section 144 through the gate; a police line with lathis.
5. Tear gas; running; gunfire only as off-screen flashes; a placard in a puddle, red ink.
6. Silence; a slow pan over empty shoes; the narrator names the martyrs.
7. Dissolve to today: the barefoot prabhat feri at dawn; flowers at the Shahid Minar.
8. A child writes "অ" on a slate; title "Bhasha amar ma."

Kit: Place: university campus with Amtala [V]; mango tree [E]; pak era pack [E†]; Shahid Minar [E†]; road/gate [V]; dawn [E]. Char: students 1950s costume [E†]; police in khaki with lathi [E†]; women in sari [E]; mourners in white-black [E†]; child [E]. Props: placards [E†]; paint brush + paint pot [M]; lathi [E]; shoes [V]; flowers/wreaths [E†]; slate + chalk [E†]. Actions: paint letters on a board [M]; march in groups through a gate [M]; police line advance [V]; run [E]; place flowers [V]; write on slate [V]. Crowd: procession with readable placards, barefoot prabhat feri [M]. Camera: B&W + red accent grade [E†]; PAN [E]; DISSOLVE [E†]; SILH [E†]. FX: tear-gas smoke [V]; off-screen gun flash [E]; letters as particles forming a shape (typographic VFX) [M]; text written stroke by stroke [M]. Sound: solemn original music [E]; crowd chant [V]; narrator [V]. Text: Bangla letters with correct conjunct shaping [E]; hand-painted Bangla lettering style [M].

Verdict: the weakest story. It is about writing, and written text is where the map is thinnest. It also needs a moving procession.

### S20. "Deyaler opare iftar" (iftar across the wall), Ramadan, 50 s

1. Hook: INS clock 6:12; title "Iftar-er 5 minute baki".
2. A rich flat's full iftar table; the family chats.
3. Through the balcony grille: a slum family on a mat with one plate of muri.
4. The rich boy watches and asks his mother.
5. Siren; low distant azan; both families make dua; split screen top and bottom.
6. He runs down with a tray and hands it over the wall; the boys grin.
7. Next day both families eat on one mat in the alley.
8. Title: "Iftar bhag korle shobai rojadar."

Kit: Place: living_room / dining [E]; balcony with grille [E]; slum [E†]; alley [V]; dusk [E]; ramadan overlay [E]. Char: rich man family [E]; mother in hijab [E]; tupi [E]; poor mother [E]; children ×3 [E]. Props: iftar spread [E]; dates [E]; jilapi [E]; red sherbet [V]; muri bowl [E†]; glass [E]; tray [E]; mat [E]; wall clock [E]; boundary wall [V]. Actions: dua raised hands [E]; run downstairs [E†]; hand a tray over a wall [V]; eat with hand [E]; sit floor [E]. Expr: thinking [E]; happy [E]. Camera: OTS through grille [E]; split screen top/bottom [E]; WS [E]. FX/Light: dusk [E]; fairy lights [E]. Sound: iftar siren [E]; azan distant licensed, low [E†]; clink [E]; warm music [E]. Text: Bangla title [E].

Verdict: well covered; the respect rules are encoded correctly. A good test of a vertical layout (balcony above slum).

### S21. "Shankhari Bazar-er Puja" (Durga Puja in Old Dhaka, two friends), 50 s

1. Hook: dhak beats; INS dhunuchi smoke; title "Puja-r ratri, Puran Dhaka".
2. A narrow Shankhari Bazar lane with lights, crowds, shell shops and a small pandal.
3. Joy (dhoti-panjabi) waits; Rafiq (tupi) arrives late with a mishti box.
4. Pandal: the murti in WS only; aarti; ulu; Joy's mother blesses both.
5. Joy's dhunuchi dance pulls Rafiq in, clumsy; the crowd cheers.
6. Prasad on a banana leaf; grandmother: "amar arek nati".
7. Bijoya embrace; a flash-forward card: semai sent at Eid.
8. Title: "Dhormo jar jar, utshob shobar."

Kit: Place: old_dhaka_lane [E]; Shankhari Bazar lane with shell shops [V]; puja pandal [E†]; night with strung lights [E]; durga_puja overlay [E†]. Char: hero Hindu youth in dhoti-panjabi [E†]; Muslim friend panjabi + tupi [E]; mother in lal-paar sari with sindoor [E†]; grandmother [E]; crowd [E]. Props: murti [E†]; dhunuchi [E†]; dhak drum + dhaki [V]; aarti lamp [V]; mishti box [E]; banana-leaf plate [V]; naru [V]; semai [E]; conch [E†]. Actions: dhunuchi dance [V]; pull a friend into a dance [E†]; bless with hand on head [V]; hug [E]; eat [E]. Crowd: cheering circle around dancers [M]. Camera: WS only on murti (rule) [E]; GROUP [E]; HANDHELD [E]. FX/Light: dhunuchi smoke [E]; fairy lights [E]; diya glow [E†]. Sound: dhak [E]; conch [E]; ulu-dhwani [E]; festive music [E†]. Text: title [E].

Verdict: good, but the crowd circle is the feeling of Puja; with strips it is two dancers before wallpaper.

### S22. "Boishakh-er jhor" (Pohela Boishakh couple + kalboishakhi), romance comedy, 50 s

1. Hook: TOP alpana on the road; "Shubho Noboborsho".
2. Mongol Shobhajatra: giant owl and tiger puppets carried by students; the couple in red-white.
3. Panta-ilish stall: she feeds him a green chilli; steam ears.
4. Mela: clay toys; they ride a hand-turned nagordola.
5. The sky goes dark green; kalboishakhi; her flower crown flies; his umbrella flips.
6. They shelter under a tea stall's tin with strangers; he gives her his gamcha.
7. The crown hangs on a kadam branch; he climbs and falls into a puddle.
8. Muddy selfie; caption "Ei bochhor-er prothom kada."

Kit: Place: city_street with alpana decal [E]; mela/fairground [E†]; tea_stall [E]; boishakh overlay [E]; kalboishakhi storm [E†]. Char: hero panjabi [E]; heroine red-white sari [E]; flower crown [E]; students [E]; strangers [E]. Props: giant procession puppets on bamboo frames carried by several people [M]; masks [E†]; panta-ilish [E†]; green chilli [V]; clay toys [E†]; nagordola wheel with riders [V]; umbrella with inside-out state [V]; gamcha [E]; kadam tree [E]. Actions: walk in a procession [V]; ride a wheel [V]; feed someone [E†]; climb tree [E†]; fall in puddle [V]; selfie [E†]; run [E]. Crowd: procession moving with puppets [M]; strangers huddled under a shade [V]. Expr: laugh [E]; disgusted/spicy [E]. Camera: TOP [E†]; TRUCK [E]; SLOMO [E]. FX/Light: dust storm, leaves [E]; rain [E]; steam ears [E]; flying object carried by wind [V]; mud splatter [E†]. Sound: dhol [E]; original Boishakh song mood [E†]; thunder [E]; rain on tin [E]. Text: Bangla greeting [E].

Verdict: the overlay gives the colour. The signature image (the Shobhajatra) is not expressible.

### S23. "Gate dhora" (gaye holud to wedding gate), comedy, 55 s

1. Hook: CU five hands smear holud on the groom's cheek; title "Holud shondhya".
2. Yellow stage, marigolds, banana-tree gate; cousins dance.
3. The bride's side smears the groom's friends; a chase; holud splash.
4. Wedding day: the bride's cousins block a ribboned gate: "50,000 taka!"
5. Bargaining like a cattle haat; a calculator on a phone.
6. The groom fakes a faint; they settle at 20,000 in 10-taka bundles.
7. The ribbon is cut; one note is fake; scream; the groom is already on stage.
8. The bride side-eyes: "Tomar bondhu ke amar bon-er shathe biye dao."

Kit: Place: wedding_hall / community centre [E]; gaye_holud overlay [E]; banana-tree gate [E]; stage with decorated sofa [E]; night [E]. Char: groom_sherwani_pagri [E]; holud_yellow [E]; bride_red_benarasi [E]; bride's cousins [E]; groom's friends [E]; uncles [E]. Props: holud bowl [E]; marigold strings [E]; ribbon across a gate [V]; scissors [E†]; calculator [V]; money bundle [E†]; fake note [V]; chouki [E]. Actions: apply holud [E†]; five hands reaching one face at once (many-to-one interaction) [M]; wedding dance [E]; chase [E]; block a doorway with a line of people [M]; faint onto another person [V]; count notes [V]; cut ribbon [V]. Crowd: guest crowd [E]. Expr: smug [E]; shocked [E]; side-eye [E]. Camera: CRASHZOOM [E]; GROUP [E]; CRANE [E†]. FX: colour powder/holud splash [E†]; confetti [E†]. Sound: shehnai [E]; crowd [E]; dhol [E]; scream [E]. Text: price numbers as bargain captions [E].

Verdict: places, costumes and props are P0-ready. The comedy is group physics that the pair solver will not scale to.

### S24. "Haor-er pani" (haor flood), narrated, 55 s

1. Narrator over EWS: April haor, golden paddy, a mound village; "Sunamganj".
2. Flash flood: farmers cut paddy in rain, bundles on heads.
3. Water climbs the mud wall; chickens on the roof; sacks packed.
4. Night on the tin roof with a lantern, a goat in the mother's lap, water all round.
5. A neighbour's boat: they pass a baby, the goat, then sacks.
6. Dawn wide: roofs like islands; a banana raft with a cow; ducks at the doors.
7. A relief boat; the father wades chest-deep for a sack.
8. Months later: green again; he plants seedlings. Narrator: "...manush abar buke."

Kit: Place: haor [E†]; paddy_field golden → flooded [E]; village_homestead on a mound [V]; rain [E]; night [E]; dawn [E]; EWS village as islands [V]. Char: farmer [E]; mother [E]; baby [E†]; children [E]; neighbour boatman [E]. Creature: goat held in lap [V]; chickens on a roof [V]; cow on a raft [V]; duck flock swimming [E]. Props: sickle [E]; paddy bundle [E]; rice sacks [E†]; hurricane lantern [E]; nouka [E]; banana raft [E†]; relief sacks [V]. Actions: cut paddy in rain [E†]; head-load [E]; sit on a roof (place part as a seat) [M]; hand a baby and an animal boat-to-roof [V]; wade chest-deep (partial submersion with moving water line) [M]; plant seedlings bent in water [E†]; wave [E]. Camera: EWS [E]; AERIAL [E†]; DRONE [E†]; time-skip [E]. FX: flood rise up a wall over time [E†]; rain [E]; ripples [E†]; lantern [E]. Sound: rain [E]; water [E]; frogs [E]; narrator in Sylheti-flavoured Bangla [M]; sad music [E]. Text: date card [E].

Verdict: fails. The flood is a whole-place level; the story needs people on roofs and in water at set depths.

### S25. "Mouwal-er bou" (Sundarbans honey hunter), narrated, 60 s

1. Narrator over EWS: a Sundarbans creek at dawn, fog, breathing roots.
2. The wife ties a tabij on his arm; three mouwals push off.
3. A brief stop at a small Bonbibi shrine (WS, no figure).
4. Masks on the backs of their heads; one climbs to a hive; smoke torch; bees.
5. Honeycomb cut into a pot; honey drips.
6. A monkey screams; deer bolt; pugmarks; CU tiger eyes in the golpata.
7. A lunge, cut to black; a far scream; a mask in the mud.
8. The wife waits at the ghat with a lantern; title "Bagh-bidhoba-der gram".

Kit: Place: mangrove [E†]; creek [E†]; mudflat with pneumatophores [E†]; tide low [E†]; fog dawn [E]; village ghat [E]; Bonbibi shrine [E†]. Char: mouwal costume with back-of-head mask [E†]; wife [E]; widow in white sari [E]; boatmen [E]. Creature: royal Bengal tiger [E]; bees swarm [E]; rhesus monkey [E]; spotted deer [E]; crocodile [E]. Props: dingi/golpata boat [E]; tabij [E]; honeycomb / hive on a branch [M]; smoke torch [V]; clay pot [E]; dao/knife [V]; lantern [E]; mask lying alone [V]. Actions: tie tabij on arm [E†]; push boat off [V]; climb tree [E†]; cut honeycomb [M]; tiger stalk and lunge [E]; tiger attack on a person (creature–human contact, always cut away) [M]; wait/stand [E]. Expr: fear [E]; grief [E]. Camera: EWS [E]; CU eyes through leaves FGFRAME [E]; cut to black [E]. FX: smoke [E]; bee swarm [E]; honey drip [V]; pugmark decals [V]. Sound: forest bed [E†]; monkey alarm call [V]; tiger growl [E]; bees buzz [E]; scream far [V]; narrator [V]. Text: title [E].

Verdict: well mapped. Missing pieces are small props and an attack beat (always a cutaway, by rule).

---

## 2. Per-story scores

Percentages are of the story's item uses. "Late" is the share of items that exist only at P1/P2 (already inside "exact").

| # | Story | Items | Exact | Variant | Subst. | Missing | Late | Key beat works? | Main blocker |
|---|---|---|---|---|---|---|---|---|---|
| S01 | Remote-er juddho | 48 | 83% | 10% | 2% | **4%** (2) | 10% | Partly | TV cannot show the serial (G3) |
| S02 | Ami meeting e | 39 | 82% | 8% | 3% | **8%** (3) | 15% | Partly | call/big-screen reveal needs nested render (G3) |
| S03 | Ek chhagol, dui bhai | 36 | 67% | 22% | 6% | **6%** (2) | 22% | Partly | goat acting (G9) |
| S04 | Machh de | 45 | 78% | 18% | 0% | **4%** (2) | 2% | Partly | khona voice unspecified (G10) |
| S05 | Nishi daak | 36 | 75% | 22% | 0% | **3%** (1) | 3% | No | voice mimic is the twist (G10) |
| S06 | Lockup e kotojon? | 34 | 76% | 15% | 0% | **9%** (3) | 18% | No | ghost visible only on CCTV (G4) |
| S07 | Cabin nombor 207 | 40 | 68% | 22% | 0% | **10%** (4) | 15% | Partly | local water (G6) |
| S08 | Pukur ghat e shondhya | 37 | 68% | 19% | 0% | **14%** (5) | 11% | No | possession (G2) |
| S09 | Gopal-er tak | 32 | 72% | 28% | 0% | **0%** (0) | 19% | Yes | canon look (G15) |
| S10 | Nasruddin, chhele ar gadha | 32 | 62% | 28% | 0% | **9%** (3) | 6% | No | pole carry is the punchline (G8) |
| S11 | Sonar kathi rupor kathi | 32 | 69% | 28% | 0% | **3%** (1) | 19% | Yes | P1 creatures and palace |
| S12 | Abbu-r Eid er panjabi | 44 | 75% | 20% | 0% | **5%** (2) | 5% | Yes | garment as prop (G14) |
| S13 | Ma, ami ashchhi | 37 | 86% | 11% | 0% | **3%** (1) | 19% | Partly | remote tile (G3) |
| S14 | Probashi ferot | 43 | 67% | 28% | 2% | **2%** (1) | 12% | Partly | journey continuity (G12) |
| S15 | Shelai machine theke graduation | 38 | 71% | 16% | 0% | **13%** (5) | 24% | Partly | moving crowds (G1) |
| S16 | POV: SSC exam er prothom 10 minute | 41 | 85% | 15% | 0% | **0%** (0) | 2% | Yes | sameness risk |
| S17 | File-er ayu | 39 | 82% | 15% | 0% | **3%** (1) | 13% | Yes | in-shot ageing (G11) |
| S18 | Dadur radio | 46 | 80% | 13% | 0% | **7%** (3) | 26% | Partly | handwriting, crowd (G5, G1) |
| S19 | Ekushe-r probhat | 37 | 57% | 24% | 0% | **19%** (7) | 30% | No | text written, procession (G5, G1) |
| S20 | Deyaler opare iftar | 38 | 89% | 11% | 0% | **0%** (0) | 11% | Yes | — |
| S21 | Shankhari Bazar-er Puja | 36 | 78% | 19% | 0% | **3%** (1) | 28% | Partly | dance circle crowd (G1) |
| S22 | Boishakh-er jhor | 43 | 77% | 19% | 0% | **5%** (2) | 26% | Partly | Shobhajatra (C10, G1) |
| S23 | Gate dhora | 41 | 80% | 15% | 0% | **5%** (2) | 15% | Partly | group interactions (G8, G1) |
| S24 | Haor-er pani | 44 | 77% | 16% | 0% | **7%** (3) | 23% | No | roof seat, wading (G7, G6) |
| S25 | Mouwal-er bou | 47 | 74% | 19% | 0% | **6%** (3) | 19% | Yes | small props |
| **All** | 25 stories | **985** | **75.5%** | **18.2%** | **0.5%** | **5.8%** (57) | **15.5%** | 7 yes, 12 partly, 6 no | |

Reading the table: the best-covered stories (S20 iftar 89%, S13 hospital 86%, S16 exam POV 85%) are home and phone
stories, which is what the P0 list was built around. The worst (S19 Ekushe 57% with 19% missing, S10 Nasruddin 62%,
S03 courtroom 67%, S14 migrant 67%) are history, text, crowds, journeys and animals acting with people. Variants are
high everywhere (18%): mostly a new recipe of an existing family (judge from lawyer, mechho petni from petni, labour camp
from hostel), which is cheap and is the architecture working as designed.

---

## 3. Gap list (deduplicated MISSING items)

The 57 MISSING tags reduce to **26 distinct gaps**: 15 architectural (G) and 11 content (C). G12 and G15 caused no
MISSING tag (each story got by with variants) but showed up as quality failures, so they are listed. Priority uses
the MASTER key: P0 is needed for most reels or for a P0 season.

### 3a. Architectural gaps (the important ones; detail in §4)

| ID | Gap | Stories (tags) | System | Pri | How to add |
|---|---|---|---|---|---|
| G1 | **Crowds that act**: move as a body, react, march, form a circle or a human wall | S02, S15 ×2, S18, S19 ×2, S21, S22, S23 (9) | place + motion | **P0** | §4.1: crowd actor, LOD rings, behaviours |
| G2 | **Possession**: one body, two wills; entry, exit, double exposure, two voices | S08 ×3 (+S06 feel) | creature + character + sound | **P0** (bhoot is a top-2 genre) | §4.2: `controlledBy` state + entity link |
| G3 | **A scene inside a screen**: TV serial, video-call remote tile, stadium big screen, CCTV of this room | S01, S02 ×2 (+S13, S06) | camera/screens + render | **P0** (video call and TV are P0) | §4.3: screen `feed` = shot rendered to texture |
| G4 | **Per-camera visibility**: seen only on CCTV, in a mirror or in a photo; blurred in one view only | S06 ×2 | camera + render | P1 (P0 for found-footage horror) | A `visibleIn: [pov…]` and `lookIn: {pov: variant}` field on any actor |
| G5 | **Text written in the world**: handwriting, painting, chalk appearing stroke by stroke in sync with a hand; letters as particles | S18, S19 ×3 | text + motion + effects | **P0** (blackboard writing is already a P0 action; Ekushe is P0 in February) | §4.4: `write-on` text state driven by the hand |
| G6 | **Water as a volume**: partial submersion at a chosen depth, local puddles and rising water, floating objects | S07 ×2, S08, S18, S24 | place + prop + character | **P0 seasonal** (monsoon and flood are P0 overlays) | §4.5: `waterline` + `submerge(depth)` + `floating` |
| G7 | **Place parts as sockets**: sit on a roof, walk a bridge, sit on a branch | S24 (+S04, S10 as variants) | place + prop sockets | P1 | Give place modules the prop socket set (`seat-n`, `stand-on`, `walk-path`) |
| G8 | **Interactions of three or more bodies, or two bodies on one prop**: five hands on a face, two people carrying a pole, two people grabbing one remote | S01, S10 ×2, S23 | motion (interaction solver) | P1 | §4.6: `n`-agent solver, shared-grip props |
| G9 | **Creature–human interaction**: animal eats a prop, is led on a rope or carried, attack beat as a cutaway | S03 ×2, S25 (+S10, S24) | creature + motion | P1 | §4.6: creature sockets + templates |
| G10 | **Voice system**: ghost voices (nasal petni, growl), one character mimicking another, two voices at once, dialect narrators | S04, S05, S24 (+S08) | sound (TTS) | **P0** (every reel speaks) | §4.9: voice catalogue, casting, `mimic` |
| G11 | **Continuous change inside one shot**: ageing on screen, a building crumbling, a basket emptying fish by fish | S04, S11, S17 | character params, prop states, place condition | P1 | §4.8: keyframed parameters inside a shot |
| G12 | **Spatial continuity across places**: one journey through airport, bus and village; four villages in a row | S14, S10 (variants only) | place + camera + director | P1 | §4.7: `route` scene type |
| G13 | **Rig beyond human limits for horror**: head turning 180°, limbs bending wrong, crawling up walls | S06 | character rig | P1 | A `horror` limit profile that unlocks joint ranges on ghosts and the possessed only |
| G14 | **Cloth as an object**: garment on a hanger or folded in a bag, a sheet folded, a shawl draped on a grave, ill-fitting clothes, a sari floating | S12 ×2, S13, S14 (+S08) | prop + character costume | P1 | A `cloth` prop family that reuses costume art (flat, folded, hung, draped-on-surface, floating) plus a `fit` parameter |
| G15 | **Named canon folk characters**: Gopal Bhar, Nasruddin, Tuntuni, Meena-like recurring kids | S09, S10 (quality) | character canon | P1 | Canon recipes as locked archetype presets with a fixed face, costume and voice; part of the series bible (MASTER 7.3 #22) |

### 3b. Content gaps (new parts, recipes or states)

| ID | Gap | Stories | System | Pri | How to add |
|---|---|---|---|---|---|
| C1 | Hand-painted Bangla lettering (placards, signboards, rickshaw art) | S19 | text | P1 (P0 in February) | Draw our own stroke-path alphabet with conjuncts in Blender or SVG; MASTER 7.3 #17 says no free font exists |
| C2 | Paint brush + paint pot (alpana, placards, banners) | S19 | prop | P1 | `stick` + `container` recipe; states `dipped`, `painting` |
| C3 | Life jacket | S07 | prop / costume | P1 | A `wear-torso` garment, orange, with a strap; launch, flood and boat stories |
| C4 | Memorial wall with names | S07 | place part / prop | P2 | `slab` + list text slot; reuse for the Shahid Minar plaque and a war memorial |
| C5 | Bamboo bridge (shanko) | S10 | place part | P1 | A walkable path module over water; ubiquitous in villages and haors |
| C6 | Convocation ground or auditorium | S15 | place | P1 | A `hall` shell + stage + chair rows; a recipe variant of `wedding_hall` |
| C7 | Graduation gown + mortarboard (worn and thrown) | S15 | costume + prop | P1 | Gown exists; add a mortarboard headwear part that can detach as a prop |
| C8 | Beehive / honeycomb on a branch | S25 | prop | P2 | A `food` recipe with `dripping` and `cut` states and a branch socket |
| C9 | Jhar-phuk (ojha blows a mantra over someone, broom sweep) | S08 | action | P1 | A non-dialogue `blow` mouth (07 has it at P1) + a hand-sweep generator aimed at a target; tag `sensitive` (folk practice) |
| C10 | Giant procession puppets (Mongol Shobhajatra owl, tiger, horse) | S22 | prop / creature | P1 (P0 for Boishakh) | Object face kit on a bamboo frame with 2–4 `carry` sockets; moves with G1 crowds |
| C11 | `cut` / sliced state for soft props (honeycomb, cake, ribbon, rope) | S25 (+S23 ribbon as variant) | prop states | P1 | Add `cut` to the 14 state primitives: split the mesh/path at a line, with pieces as children |

Tally of the 57 tags: G1 9, G2 3, G3 3, G4 2, G5 4, G6 5, G7 1, G8 4, G9 3, G10 3, G11 3, G13 1, G14 4 (45
architectural), and C1–C11 one each except C7 with 2 (12 content).

---

## 4. Systemic gaps: what the architecture cannot express

These matter more than the content gaps. A missing prop is a week of art. Each gap below changes a contract (scene
JSON, socket model or shot tuple), so it must be designed before Phases 2–6 freeze those contracts. Ordered by impact.

### 4.1 Crowds are wallpaper (G1, 7 of 25 stories)

Crowd strips (02 family L) are static; instanced crowds (07) are one P1 line; MASTER 7.3 #16 already calls this open.
The audit shows how often the **peak of a reel is a crowd**: the six in the stadium (S02), the shift change and the
convocation (S15), the victory dawn (S18), the march and the prabhat feri (S19), the dhunuchi circle (S21), Mongol
Shobhajatra (S22) and the human wall at the gate (S23). Most P0 festivals depend on it.

Needed: a **crowd actor** in the scene JSON (region, density, flow direction, a costume pool filtered by era, region
and festival, and a behaviour: `cheer`, `wave`, `march(path)`, `flee`, `circle(target)`, `wall(gate)`, `queue`);
**three LOD rings** (cast, near extras on a cheap rig with 4–6 looping acts, far strips); **held items per extra**
(distinct placards, flags, candles, puppets); **reaction coupling**, where a contact-frame event (a six, an off-screen
shot, the bride entering) ripples through the crowd with phase offsets; and a crowd sound bed that follows the
behaviour. Slogans must be original and pass the text filter.

### 4.2 Possession: one body, two wills (G2)

07 has "possession" as a P1 look (white eyes, head jerk, low voice). That is a skin, not a state. The audience expects
the arc: the ghost enters, the victim acts as the ghost, the ojha drives it out, it leaves. The cast model (one
character, one look, one voice) cannot say "this is the bou, driven by the shakchunni".

Proposal: a `controlledBy` field that overrides **behaviour, not identity**: emotion set, gait, voice (a blend of both,
G10), alive layers (no blinking) and rig limits (G13). An entity link draws the ghost as a double exposure aligned to
the host's skeleton; entry and exit are beats with an effect. The same mechanism gives jinn possession, hypnosis,
body-swap comedy and enchanted princes. Rule 8 (markers follow identity) and rule 4 (never in a place of worship)
apply; the ojha is folk practice and tagged `sensitive`.

### 4.3 A scene inside a screen (G3)

Screen kits (06) show **UI events** in four presentations. Stories need a screen whose content is **another shot**:
the serial on the TV (S01), the stadium on the video call and his face on the big screen (S02), the son's dorm on the
mother's phone (S13), the lockup on its own CCTV monitor (S06). 05 even gives the TV a "drama" state with nothing to
draw. Proposal: a screen field `feed: shotRef | uiScript`; a `shotRef` is rendered to a texture (nested clipped group
in 2D, render target in 3D) under the kit's chrome. Add a small **show-in-show** library: serial with triple zoom,
cricket broadcast with a score bug, cooking show, news anchor, generic ad. Cap nesting at one level.

### 4.4 Text written in the world (G5, C1)

Text slots switch content (`text-changed`). Three P0 needs are not covered: the teacher **writing on the blackboard**
(a P0 action in MASTER §2.6, but the words just appear), a mother **writing a letter** (S18) and students **painting
placards** (S19). Proposal: a `write-on` state on any text slot, revealing a single-stroke Bangla font (our own, C1,
shaped by HarfBuzz per MASTER 7.3 #17) in stroke order, driven by the writing hand's contact frames so the pen tip and
the ink agree. The same machinery gives chalk dust, Doodle-style notes, painted signs, hand-lettered title cards (a
freshness lever for every narration reel) and a `text → particles` effect for the Ekushe letters.

### 4.5 Water has no depth (G6)

Water is a ground type plus a whole-place flood overlay; swimming masks the body at one plane. Stories put people
**in** water at chosen depths: wading chest-deep (S24), hiding under hyacinth (S18), the drowned ghost's local puddle
(S07), a sari floating (S08). Proposal: a `waterline` per place region (height, flow, ripple), keyable over time; a
`submerge(depth)` state on any actor or prop (clip, ripple ring, darken below); and a `floating` prop state.

### 4.6 Interactions are pairs; creatures are not partners (G8, G9)

The solver binds A's socket to B's target. It breaks on **more than two bodies or a shared prop**: five hands on one
face (S23), two men carrying a donkey on a pole (S10), two women grabbing one remote while the son is pulled between
them (S01), a family passing a baby, a goat and sacks from a roof to a boat (S24). It needs `n` agents on one target
with queued or simultaneous contacts, and props with grip sockets owned by different agents and solved together.
It also has **no creature templates**: a goat eating a file and "choosing" a brother (S03), a goat in a lap and a cow
on a raft (S24), a tiger attack that must cut away (S25). Add creature sockets (`mouth`, `lead`, `back`, `lap-hold`,
`legs-bound`) and templates `eat(prop)`, `lead(rope)`, `carry(creature)`, `approach(target)` with hesitation, and
`attack → cutaway`.

### 4.7 Places are islands (G7, G12)

**Place parts have no sockets.** A family cannot sit on its roof in a flood (S24), Nasruddin cannot walk a bamboo
bridge (S10), a tray cannot cross a wall between a balcony and a slum (S20). Place modules should inherit the prop
socket schema. **No journeys.** Places are picked per shot, so S14 (camp → airport → bus → path → grave) and S10 (four
villages) lose the feeling of travel (MASTER 7.3 #21). Add a `route` scene type (ordered places, a carrier such as
feet, a bus window or a boat, a time-of-day ramp), threshold matches (one door from both sides) and window views that
can change region within a shot.

### 4.8 Change is per shot, not in shot (G11)

States switch between shots. Beats need them to move **inside** a shot: a beard whitening as the calendar flies (S17),
a palace crumbling (S11), a basket emptying (S04), water climbing a wall (S24). Allow any numeric parameter (age,
condition, fill, water height, light) to take a keyframed curve, and give discrete states a `sequence` mode.

### 4.9 Voice is missing from the map (G10)

Every reel speaks, and voice is the largest unmapped system (MASTER 7.3 #15). The bhoot genre is defined by voice:
the petni's nasal voice (S04), the nishi using the mother's voice (S05) and the possessed bou's two voices (S08).
Regional stories want dialect: Sylheti (S24), Dhakaiya (S21), Nadia speech for Gopal (S09). Needed: a voice catalogue
(age, gender, dialect, narrator style), casting locked per character and series, ghost and creature filters as named
recipes, and `mimic(character)` (the same voice id with a warp that slides from clean to uncanny).

### 4.10 Smaller structural gaps

- **Rig limits (G13):** a `horror` joint-limit profile, usable only by ghosts and the possessed, so comedy never
  produces a broken-neck pose.
- **Cloth as an object (G14):** a panjabi on a hanger (S12), a shawl on a grave (S14), a folded sheet on an empty bed
  (S13), a too-big panjabi on a boy (S12). These are some of the most tear-jerking images in Bangla reels. Add a
  `cloth` prop family that reuses costume art (folded, hung, draped, floating) and a `fit` parameter on costumes.
- **Canon folk characters (G15):** the page memory deliberately varies non-canon looks every 30 reels, which is
  wrong for Gopal Bhar and Nasruddin. Ship them as canon presets.
- **Per-camera truth (G4):** `visibleIn` and per-POV variants (a ghost only on CCTV, a wrong reflection, a face missing
  from a photo). This is cheap, but it must be in the scene schema before the renderer is written.

---

## 5. Other findings

1. **The noun inventory is good.** Almost everything these stories need is named somewhere; 179 of the 985 item uses
   needed only a new recipe, parameter or state, and only 5 needed a stand-in. The 02 place list, 05 prop list and 04
   folklore table did their job.
2. **The P0 line is too low for the calendar.** S18, S19, S21 and S22 take 26–30% of their items from P1/P2 (era
   packs, Shahid Minar, pandal, dhunuchi, masks, kalboishakhi, B&W + red grade). Phase 7 (overlays and eras) comes last,
   but February, March, April and October arrive every year. Ship each seasonal pack a month before its date.
3. **Horror will converge.** S04, S05 and S08 all reach for village night, fog, lantern, DUTCH and fox howl. Rotate
   more horror places (lockup, launch cabin, hospital, hostel, haor at night) and add non-blue horror light (sodium
   orange, tube-light green, red emergency).
4. **Exam and office reels will look alike.** S16 and S17 are fully covered but use the same five or six hero props
   each time. These families need more decals and dressing than others, because the freshness engine can only rotate
   what exists.
5. **Roles are not archetypes.** Judge, peon, invigilator, ojha, OC, porter, dhaki and nurse are presets plus a costume
   and a prop. Add a role → (archetype, costume, signature prop) table so the director can ask for "piyon".
6. **Respect rules held up.** Dua, a low distant azan, Eid prayer from behind, the murti only in WS, the faceless 1971
   army, off-screen gunfire in 1952, the Bonbibi shrine without a figure and the tiger attack as a cutaway were all
   expressible. Two rules are still open: the ojha's ritual tone, and children in horror and slipper gags (MASTER
   7.3 #18).
7. **Caveats.** P1 places (police station, courtroom, launch, haor) score exact as recipes even where their key
   behaviour fails, which is why the key-beat column exists. This tests the map, not rendered quality (3D saris, nets
   and ghost hair are MASTER 7.3 #30).

**Recommended changes to MASTER before Phase 2:**

1. Add the schema fields now, even if unused: crowd actors, `controlledBy`, `visibleIn`, screen `feed`,
   `waterline`/`submerge`, place sockets, in-shot parameter curves and `route`.
2. Make voice a numbered system (#11) with its own phase.
3. Move `write-on` text and the single-stroke Bangla font into Phase 5.
4. Re-sequence Phase 7 against the festival calendar.
5. Next audit: the same 25 stories in Stick and Doodle (crowds and water are cheaper there), plus 25 English and
   diaspora stories (MASTER 7.3 #28).
