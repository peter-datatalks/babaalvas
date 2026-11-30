/**
 * Gentle, age-adapted advice. Never suggests cry-it-out / extinction methods.
 * Everything here is general guidance, not medical advice.
 */
import type { FeedingType } from '../domain/types';
import { formatDurationLong, formatTime } from '../lib/time';
import type { Recommendation } from './calculator';
import type { NightSummary } from './night';

export type AgeBand = 'newborn' | 'young' | 'infant' | 'toddler';

export function ageBand(weeks: number): AgeBand {
  if (weeks < 8) return 'newborn';
  if (weeks < 16) return 'young';
  if (weeks < 52) return 'infant';
  return 'toddler';
}

export const DISCLAIMER =
  'Az ajánlás becslés, nem orvosi tanács. Minden baba más, az alvásigény babánként eltér – a baba jelzései fontosabbak a számított időpontnál. Ha aggódsz, kérdezd a védőnőt vagy a gyermekorvost.';

export function sleepyCues(band: AgeBand): { early: string[]; late: string[] } {
  switch (band) {
    case 'newborn':
    case 'young':
      return {
        early: ['ásítás', 'elfordulás, tekintet elkerülése', 'révedő, „üveges” tekintet', 'szemek, arc dörzsölése', 'lassuló mozgás, csendesedés', 'kipirosodó szemhéj, szemöldök'],
        late: ['nyűgösség, sírás', 'ívbe feszülés', 'ökölbe szorított kéz, rángatózó mozgás', 'nehezen vigasztalható'],
      };
    case 'infant':
      return {
        early: ['ásítás', 'szemdörzsölés', 'fülhúzogatás', 'csökkenő érdeklődés a játék iránt', 'elfordulás, bújás', 'kipirosodó szem'],
        late: ['nyűgösség, sírás', 'hirtelen „felpörgés”', 'ügyetlenebb mozgás', 'csak ölben marad meg'],
      };
    case 'toddler':
      return {
        early: ['ásítás', 'szemdörzsölés', 'csendesebb, bújósabb lesz', 'a cumi, a kedvenc plüss keresése'],
        late: ['hiszti, sírás', 'túlpörgés, rohangálás', 'ügyetlenebb, többet esik', 'nehezen tereli el semmi'],
      };
  }
}

export function suggestedMethods(band: AgeBand, feeding: FeedingType): string[] {
  const nursing = feeding !== 'formula' ? 'szoptatás, cicizés – ilyen korban teljesen természetes, hogy evés közben alszik el' : 'nyugodt cumisüveges etetés, ölelésben';
  switch (band) {
    case 'newborn':
      return [nursing, 'ringatás, halk „ssss” hang', 'hordozás, kontaktalvás', 'babakocsis séta'];
    case 'young':
      return [nursing, 'ringatás, ölben dúdolás', 'hordozó vagy babakocsi', 'sötétített szoba és fehér zaj', 'kiságyba fektetés álmosan, melletted maradva, ha ez beválik'];
    case 'infant':
      return ['rövid, mindig azonos altatási rutin (pelenka, alvózsák, dal)', nursing, 'ringatás vagy simogatás a kiságyban', 'melletted maradva, halk szavakkal', 'sötét szoba, fehér zaj'];
    case 'toddler':
      return ['kiszámítható rutin: mese, dal, ölelés', 'jelenlét a szobában, nyugtató szavak', 'kedvenc alvótárs (plüss, textil)', 'nyugodt, félhomályos környezet'];
  }
}

export interface Tip {
  id: string;
  title: string;
  body: string[];
}

/** The tip library – each topic adapted to the baby's age band. */
export function tipLibrary(band: AgeBand, feeding: FeedingType): Tip[] {
  const young = band === 'newborn' || band === 'young';
  const breastfed = feeding !== 'formula';
  return [
    {
      id: 'short-nap',
      title: 'Rövid nappali alvás után',
      body: [
        young
          ? 'Ebben a korban a 30–45 perces alvás (egy alvásciklus) nagyon gyakori és teljesen normális.'
          : 'Egy-egy rövid alvás bármikor előfordulhat – a nap többi része még kiegyenlítheti.',
        'A következő ébrenléti időt érdemes kicsit rövidebbre venni, hogy ne fáradjon túl.',
        'Ha ébredéskor még álmosnak tűnik, egy rövid ringatással, öleléssel néha visszaalszik.',
        'Napközben a hordozóban vagy babakocsiban töltött hosszabb alvás is ugyanúgy „számít”.',
      ],
    },
    {
      id: 'long-nap',
      title: 'Hosszú nappali alvás után',
      body: [
        'Egy hosszú, pihentető alvás után a következő ébrenléti idő lehet kicsit hosszabb.',
        young
          ? 'Ha a nappali alvás nagyon hosszúra nyúlik (2 óra felett), finoman fel is ébresztheted etetéshez, hogy az éjszakai alvás és az etetések ritmusa egyensúlyban maradjon.'
          : 'Ha a késő délutáni alvás nagyon elhúzódik, az esti lefekvés kitolódhat – ilyenkor finoman ébresztheted.',
        'Ébredés után legyen fény, beszélgetés, játék – ez segít a nappal-éjszaka ritmusnak.',
      ],
    },
    {
      id: 'hard-settle',
      title: 'Ha nehezen alszik el',
      body: [
        'Gyakori ok, hogy még nem elég álmos, vagy épp már túlfáradt – figyeld, melyik lehet.',
        'Csökkentsd az ingereket: sötétebb szoba, halk hang, lassú mozdulatok.',
        'Próbálj ki egy másik, megszokott módszert (ringatás, hordozás, cici), és maradj vele.',
        'Te is lassíts: a nyugodt légzésed, lassú ringatásod átragad a babára.',
        'Ha 15–20 perc után sem megy, egy rövid szünet (pl. séta a lakásban) után újrapróbálhatod.',
      ],
    },
    {
      id: 'overtired',
      title: 'Túlfáradás esetén',
      body: [
        'Túlfáradt baba gyakran „pörög”, sír, ívbe feszül – ez nem rossz szokás, hanem jelzés.',
        'Most a megnyugtatás a cél: ölelés, ringatás, hordozás, cici – ami a leggyorsabban segít.',
        'Erős ingerek helyett sötét, csendes környezet és sok testközelség.',
        'A következő ébrenléti időt érdemes rövidebbre venni, az esti lefekvést akár korábbra hozni.',
      ],
    },
    {
      id: 'bedtime',
      title: 'Esti altatás',
      body: [
        'Egy rövid, minden este azonos sorrendű rutin (fürdés vagy törölgetés, pizsama, etetés, dal) segít ráhangolódni.',
        'A rutint kezdd a becsült lefekvés előtt 20–40 perccel, hogy ne kapkodva teljen.',
        'Este tompított fény, nyugodt hangok; reggel sok természetes fény – ez segíti a belső órát.',
        young
          ? 'Ebben a korban az esti lefekvés még változékony lehet – teljesen rendben van, ha napról napra eltér.'
          : 'A kiszámítható, nagyjából azonos lefekvési idő sokat segít, de egy-egy eltérés nem baj.',
        'Biztonságos alvás: hanyatt fektetés, üres, kemény matrac, a szülők szobájában.',
      ],
    },
    {
      id: 'night-wakings',
      title: 'Gyakori éjszakai ébredések',
      body: [
        young
          ? 'Ebben a korban az éjszakai ébredések és etetések természetesek és szükségesek.'
          : 'Az éjszakai ébredések hátterében gyakran fejlődési ugrás, fogzás, betegség vagy szeparációs időszak áll – ezek elmúlnak.',
        'Éjjel legyen minden halk és sötét: kevés beszéd, tompa fény, csak a szükséges pelenkázás.',
        'Válaszolj a baba jelzéseire – a biztonságérzet hosszú távon a nyugodtabb alvást segíti.',
        'Ha egyszerre több változás jön (pl. sok ébredés + rossz evés, láz), kérdezd a gyermekorvost.',
        'Gondolj magadra is: amikor lehet, pihenj napközben, és kérj segítséget a családtól.',
      ],
    },
    {
      id: 'nursing-to-sleep',
      title: 'Szoptatás közbeni elalvás',
      body: [
        breastfed
          ? 'Szopizás közben elaludni biológiailag természetes – az anyatej és a szopás is segíti az elalvást.'
          : 'Etetés közben elaludni természetes – a teli pocak és az ölelés megnyugtat.',
        'Nem kell „leszoktatni” róla. Ha szeretnéd, idővel fokozatosan más elemeket is beépíthetsz (dal, ringatás).',
        'Ha a baba már alszik, nem baj, ha a komfortszopizás tovább tart – ez is megnyugvás.',
        'Ha később változtatni szeretnél, lassan, kis lépésekben, a baba tempójában haladj.',
      ],
    },
  ];
}

export interface AdviceCard {
  headline: string;
  summary: string;
  topicIds: string[];
  cues: { early: string[]; late: string[] };
  methods: string[];
}

export interface AdviceContext {
  ageWeeks: number;
  feeding: FeedingType;
  now: number;
  lastNight?: NightSummary | null;
}

/** Personalised advice card shown after each sleep. */
export function buildAdvice(rec: Recommendation, ctx: AdviceContext): AdviceCard {
  const band = ageBand(ctx.ageWeeks);
  const topicIds: string[] = [];
  const parts: string[] = [];
  let headline: string;

  if (rec.lastNap) {
    const dur = formatDurationLong(rec.lastNap.durationMinutes, true);
    if (rec.lastNap.quality === 'short') {
      headline = `A baba ${dur} aludt. Ez rövid nappali alvás volt.`;
      parts.push('A következő ébrenléti időt érdemes valamivel rövidebbre venni.');
      topicIds.push('short-nap');
    } else if (rec.lastNap.quality === 'long') {
      headline = `A baba ${dur} aludt – szép, hosszú alvás volt.`;
      parts.push('A következő ébrenléti idő lehet kicsit hosszabb.');
      topicIds.push('long-nap');
    } else {
      headline = `A baba ${dur} aludt.`;
    }
    if (rec.lastNap.difficulty === 'hard') topicIds.push('hard-settle');
    if (rec.lastNap.method === 'nursing') topicIds.push('nursing-to-sleep');
  } else {
    headline = `Ma reggel ${formatTime(rec.awakeSince)}-kor ébredt.`;
    if (ctx.lastNight && ctx.lastNight.wakings >= 3) {
      parts.push(`Az éjszaka ${ctx.lastNight.wakings} ébredéssel telt – ha fáradtnak tűnik, az első altatást korábban is kezdheted.`);
      topicIds.push('night-wakings');
    }
  }

  const range = `${formatTime(rec.earliest)}–${formatTime(rec.latest)}`;
  if (rec.kind === 'bedtime') {
    parts.push(`Az esti lefekvés becsült ideje: ${range}. A rutint kezdheted kb. 20–30 perccel előtte.`);
    topicIds.push('bedtime');
  } else {
    parts.push(`A következő altatást ${range} között érdemes elkezdeni.`);
  }

  if (rec.status === 'overdue') {
    parts.push('Már túl van a becsült ablakon – ha nyűgös, most a megnyugtatás a legfontosabb.');
    topicIds.unshift('overtired');
  }

  parts.push('Figyeld az álmosság jeleit – ezek fontosabbak a számított időpontnál.');

  return {
    headline,
    summary: parts.join(' '),
    topicIds: Array.from(new Set(topicIds)),
    cues: sleepyCues(band),
    methods: suggestedMethods(band, ctx.feeding),
  };
}
