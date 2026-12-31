// Lista de cuvinte. Poți înlocui liber orice cuvânt; păstrează virgulele dintre ele
// și câte 80 de cuvinte în fiecare listă (`npm test` verifică numărul și dublurile).

const LISTS = {
  3: {
    desen: `
      umbrelă, casă, soare, pisică, bicicletă, copac, pește, ochelari, stea, floare,
      mașină, barcă, scaun, masă, ceas, cheie, pahar, inimă, măr, banană,
      om de zăpadă, fluture, șarpe, lună, nor, curcubeu, tren, avion, minge, pălărie,
      pantof, tricou, foarfecă, carte, creion, lingură, furculiță, tort, înghețată, morcov,
      ciupercă, ananas, strugure, cireașă, iepure, elefant, girafă, broască țestoasă, melc, păianjen,
      pasăre, rață, porc, câine, ou, pâine, pizza, scară, ușă, fereastră,
      pat, lampă, telefon, televizor, munte, insulă, cort, foc de tabără, lumânare, cadou,
      balon, zmeu, robot, fantomă, coroană, sabie, ancoră, semafor, pod, castel`,
    vorbit: `
      școală, vacanță, mamă, doctor, zăpadă, mare, ciocolată, lapte, cafea, dimineață,
      frate, prieten, Crăciun, Paște, vară, iarnă, zi de naștere, polițist, profesor, bucătar,
      grădină, piață, bani, muzică, film, fotbal, spital, farmacie, benzinărie, hotel,
      supermarket, bibliotecă, parc, frigider, aragaz, mașină de spălat, aspirator, săpun, prosop, pastă de dinți,
      ploaie, vânt, tunet, noapte, vis, poveste, glumă, cântec, dans, teatru,
      bunică, nepot, vecin, nuntă, familie, limbă străină, calendar, ziar, scrisoare, internet,
      parolă, fotografie, pașaport, bilet, plajă, munți, pădure, lac, sat, oraș,
      sare, zahăr, miere, supă, sarmale, mămăligă, cozonac, clătite, salată, brânză`,
    'mimă': `
      a dormi, a mânca, a înota, a pescui, a conduce, a scrie, a citi, a plânge, a râde, a cânta la chitară,
      a cânta la pian, a se spăla pe dinți, a se pieptăna, a face duș, a bea apă, a tăia ceapă, a mătura, a spăla geamurile, a călca rufe, a găti,
      a fotografia, a dansa, a fugi, a sări coarda, a urca scările, a bate la ușă, a vorbi la telefon, a deschide o umbrelă, a tremura de frig, a strănuta,
      maimuță, găină, pinguin, cangur, urs, leu, cal, vacă, crocodil, broască,
      boxer, balerină, dirijor, pompier, frizer, chelner, pictor, dentist, șofer, bebeluș,
      somnoros, supărat, speriat, fericit, obosit, a juca tenis, a juca baschet, a juca fotbal, a schia, a patina,
      a ridica greutăți, a face yoga, a aplauda, a saluta, a trimite un pupic, a se machia, a se bărbieri, a lega șireturile, a îmbrăca o haină, a privi la ceas,
      a hrăni porumbeii, a legăna un copil, a împinge un cărucior, a suna din clopoțel, a sufla în lumânări, a mirosi o floare, a mânca spaghete, a bea cu paiul, a arunca gunoiul, a planta un copac`,
  },
  4: {
    desen: `
      far, submarin, elicopter, moară de vânt, vulcan, cascadă, piramidă, iglu, dinozaur, dragon,
      sirenă, unicorn, vrăjitoare, pirat, comoară, hartă, busolă, telescop, microscop, stetoscop,
      seringă, scaun cu rotile, ambulanță, tractor, excavator, macara, camion, rachetă, satelit, farfurie zburătoare,
      cactus, palmier, bambus, trandafir, ghindă, stup, cuib, pânză de păianjen, acvariu, colivie,
      caracatiță, rechin, balenă, meduză, căluț de mare, flamingo, papagal, bufniță, arici, veveriță,
      cămilă, zebră, cerb, liliac, scorpion, trompetă, harpă, tobă, saxofon, acordeon,
      candelabru, șemineu, fântână, gard, labirint, puzzle, șah, zar, carusel, montagne russe,
      parașută, planor, sanie, patine, trofeu, medalie, clepsidră, capcană de șoareci, cântar, sperietoare`,
    vorbit: `
      răbdare, noroc, secret, coșmar, amintire, promisiune, surpriză, curaj, invidie, gelozie,
      concediu, salariu, ședință, interviu, demisie, pensie, chirie, impozit, reducere, garanție,
      alergie, răceală, vaccin, rețetă, dietă, vegetarian, insomnie, sforăit, migrenă, anestezie,
      alegeri, președinte, avocat, judecător, martor, detectiv, spion, ostatic, evadare, recompensă,
      Dunărea, Delta Dunării, Dracula, Transfăgărășan, București, Marea Neagră, Turnul Eiffel, Egipt, Antarctica, Australia,
      proverb, dicționar, traducere, accent, zvon, bârfă, sarcasm, compliment, scuză, ceartă,
      horoscop, superstiție, magie, telepatie, extraterestru, gravitație, eclipsă, cutremur, secetă, inundație,
      autostop, ambuteiaj, amendă, permis de conducere, vamă, decalaj orar, suvenir, bagaj, ghid turistic, croazieră`,
    'mimă': `
      a parca lateral, a schimba un bec, a monta un cort, a vopsi un gard, a coase un nasture, a împacheta un cadou, a trage la vâsle, a face surf, a escalada, a sări cu parașuta,
      a trage cu arcul, a juca golf, a juca bowling, a juca biliard, a juca șah, a juca popice, scrimă, sumo, karate, haltere,
      a hipnotiza, a jongla, a merge pe sârmă, magician, mim, clovn, marionetă, statuie, zombi, vampir,
      robinet stricat, pinball, mașină de scris, lift, ușă rotativă, ceas cu cuc, prăjitor de pâine, uscător de păr, bandă de alergare, mixer,
      struț, cocostârc, leneș, gorilă, cameleon, cobră, crab, furnică, albină, păun,
      chirurg, arbitru, barman, bijutier, cosmonaut, scafandru, lunetist, hoț de buzunare, dresor de lei, paznic,
      a avea sughiț, a avea rău de mare, a avea o crampă, a fi înțepat de un țânțar, a călca pe o piesă de lego, a aluneca pe gheață, a rata autobuzul, a pierde cheile, a uita parola, a se împiedica,
      a face un selfie, a da cu zarul, a împărți cărți de joc, a frământa aluat, a mulge o vacă, a tunde iarba, a tăia lemne, a pune o perfuzie, a certa un copil, a cere în căsătorie`,
  },
  5: {
    desen: `
      salt pe Lună, efect de seră, sistem solar, lanț trofic, evoluție, inteligență, ecou, reciclare, coadă la casă, oră de vârf,
      numărat oi, drum fără întoarcere, vârful aisbergului, cal troian, mărul lui Newton, turnul din Pisa, Marele Zid Chinezesc, Stonehenge, sfinx, Statuia Libertății,
      arheolog, astronom, apicultor, scamator, gondolier, lampadar, periscop, parapantă, funicular, ecluză,
      hibernare, migrație, fosilă, metamorfoză, polenizare, umbră, reflexie, miraj, avalanșă, tornadă,
      cod de bare, amprentă, radiografie, partitură, organigramă, rebus, origami, tatuaj, mozaic, vitraliu,
      zid de apărare, catapultă, ghilotină, armură, sarcofag, papirus, totem, bumerang, abac, alambic,
      cerc vicios, prag, jumătate, infinit, echilibru, contrast, simetrie, perspectivă, graniță, rețea,
      pastă carbonara, fondue, piure, omletă, degustare de vin, picnic, gură de metrou, bancomat, contrabandă, naufragiu`,
    vorbit: `
      ironie, nostalgie, empatie, ipocrizie, destin, karma, libertate, democrație, birocrație, corupție,
      inflație, dobândă, faliment, acțiuni la bursă, monopol, sponsor, brevet, plagiat, cenzură, propagandă,
      paradox, metaforă, ipoteză, statistică, probabilitate, algoritm, inteligență artificială, realitate virtuală, criptomonedă, nor informatic,
      Revoluția Franceză, Renaștere, Evul Mediu, Imperiul Roman, Olimpiadă, Premiul Nobel, Mihai Eminescu, Constantin Brâncuși, Nadia Comăneci, Vlad Țepeș,
      ADN, sistem imunitar, metabolism, adrenalină, placebo, antibiotic, transfuzie, cofeină, vitamină, colesterol,
      compromis, prejudecată, tabu, conștiință, intuiție, déjà-vu, amnezie, obsesie, fobie, procrastinare,
      a face din țânțar armăsar, a bate câmpii, a tăia frunze la câini, a avea ac de cojoc, a pune paie pe foc, apă de ploaie, la paștele cailor, calcâiul lui Ahile, mâna dreaptă, frecție la picior de lemn,
      genealogie, moștenire, testament, exil, azil, diplomat, embargou, armistițiu, referendum, constituție`,
    'mimă': `
      emoție, plictiseală, vinovăție, mândrie, dezamăgire, rușine, lene, foame, sete, vertij,
      iubire la prima vedere, a rupe tăcerea, a pune punctul pe i, a merge pe burtă, a trage chiulul, a spăla putina, a sta ca pe ace, a înghiți în sec, a-și mușca limba, a face cu ochiul,
      Titanic, King Kong, Tarzan, Charlie Chaplin, Superman, Mona Lisa, Romeo și Julieta, Cenușăreasa, Pinocchio, Zorro,
      gravitație zero, cutremur în bloc, somnambul, invizibil, hologramă, contorsionist, ventriloc, dublură, cascador, paparazzo,
      dirijor de circulație, agent secret, controlor de bilete, degustător, cartograf, sculptor, tâmplar, sticlar, olar, ceasornicar,
      paralizie, amețeală, insolație, claustrofobie, frică de înălțime, a fi blocat în lift, a intra la apă rece, a trece prin controlul de securitate, a asambla mobilă, a naviga pe furtună,
      împăratul fără haine, scaune muzicale, v-ați ascunselea, baba oarba, tras de funie, leapșa, șotron, karaoke, orchestră, paradă,
      copiat la examen, primul sărut, zi proastă, nuntă tradițională, coadă la ghișeu, ultimul tren, foc de artificii, ploaie torențială, gimnastică ritmică, telenovelă`,
  },
};

const parse = (text) => text.split(',').map((w) => w.trim().replace(/\s+/g, ' ')).filter(Boolean);

export const WORDS = Object.fromEntries(
  Object.entries(LISTS).map(([value, kinds]) => [
    value,
    Object.fromEntries(Object.entries(kinds).map(([kind, text]) => [kind, parse(text)])),
  ]),
);

// Un cartonaș are 6 cuvinte, în ordinea culorilor din SLOTS, dintre care unul roșu (rundă deschisă).
export const CARDS = Object.entries(WORDS).flatMap(([value, k]) => {
  const half = k.desen.length / 2;
  return Array.from({ length: half }, (_, i) => ({
    id: `${value}-${i + 1}`,
    value: Number(value),
    words: [k.desen[i], k.vorbit[i], k['mimă'][i], k.desen[i + half], k.vorbit[i + half], k['mimă'][i + half]],
    red: i % 6,
  }));
});
